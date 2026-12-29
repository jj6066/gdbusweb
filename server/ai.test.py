import os,sys,tempfile,sqlite3,pathlib
from types import SimpleNamespace
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
with tempfile.TemporaryDirectory(dir=ROOT/'logs',prefix='ai-test-') as folder:
    os.environ['SSAS_CHAT_DB_PATH']=str(pathlib.Path(folder)/'chat.db')
    os.environ['SSAS_LINE_LOG_PATH']=str(pathlib.Path(folder)/'line.log')
    sys.argv=['qiguan_line.py','--ini',str(ROOT/'gdbus.json'),'--port','5175']
    import qiguan_line as service
    event=SimpleNamespace(source=SimpleNamespace(type='user',user_id='test-user',group_id=None,room_id=None),message=SimpleNamespace(id='test-message',type='text'))
    profile={'display_name':'測試使用者'}
    service.record_line_turn(profile,event,'測試問題','test-user','line:test-user','user')
    service.record_line_turn(profile,event,'測試回答','test-user','line:test-user','assistant')
    with sqlite3.connect(os.environ['SSAS_CHAT_DB_PATH']) as db:
        assert db.execute('pragma journal_mode').fetchone()[0]=='delete'
        assert db.execute('select count(*) from _users').fetchone()[0]==1
        assert db.execute('select role,text from _log order by id').fetchall()==[('user','測試問題'),('assistant','測試回答')]
        assert db.execute('pragma integrity_check').fetchone()[0]=='ok'
    web=service.build_web_session_key('test-user')
    line=service.build_line_session_key(event)
    assert web!=line
    service.remember_exchange(web,'網站問題','網站回答')
    assert service.get_session_history(line)==[]
    assert service.get_session_history(web)[0]['content']=='網站問題'
    from rag_core import LazyApprovedEmbeddings
    fake=SimpleNamespace(embed_query=lambda s:s,embed_documents=lambda s:s)
    embedding=LazyApprovedEmbeddings();embedding._backend=fake
    assert embedding.embed_query('問題')=='query: 問題'
    assert embedding.embed_documents(['文件'])==['passage: 文件']
    print('LINE 對話保存、非 WAL、網站／LINE 隔離與 E5 編碼測試通過')

    from unittest.mock import patch
    import json
    class Response:
        def __init__(self,events):self.events=events
        def __enter__(self):return self
        def __exit__(self,*args):pass
        def raise_for_status(self):pass
        def iter_lines(self):return iter(json.dumps(e).encode() for e in self.events)
    def result(answer):return Response([{'type':'delta','content':'partial'},{'type':'done','data':{'ok':True,'answer':answer,'sources':[{'name':'a.pdf'},{'name':'a.pdf'}]}}])
    with patch.object(service.requests,'post',return_value=result('共享推論回答')) as post:
        got=service.answer_support_question('問題',web)
        assert got.answer=='共享推論回答' and got.sources==['a.pdf']
        assert post.call_args.args[0]=='http://127.0.0.1:5174/gdbus/api/chat'
        assert post.call_args.kwargs['json']['session_id']==service.inference_session_id(web)
        assert service.inference_session_id(web)!=service.inference_session_id(line)
    for events in [[{'type':'error','error':'GPU failure'}],[{'type':'delta','content':'incomplete'}],[{'type':'done','data':{'ok':True,'answer':'bad','llm_error':'LLM failure'}}]]:
        with patch.object(service.requests,'post',return_value=Response(events)):
            try:service.answer_support_question('問題',web)
            except RuntimeError:pass
            else:raise AssertionError('failed stream must fail')
    with patch.object(service.requests,'post',return_value=Response([])) as post:
        service.clear_session(web)
        assert post.call_args.args[0].endswith('/chat/reset')
        assert post.call_args.kwargs['json']['session_id']==service.inference_session_id(web)
    assert 'rag_core' not in __import__('inspect').getsource(service)
    print('Shared inference routing, sources, isolation, reset and failure tests passed')
