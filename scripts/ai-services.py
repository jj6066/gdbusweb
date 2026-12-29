#!/usr/bin/env python3
"""Start the local RAG admin (5174) and website/LINE service (5175)."""
import json,os,pathlib,socket,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
config=json.loads((ROOT/'gdbus.json').read_text())
env=os.environ.copy()
env.update({'RAG_EMBEDDING_DEVICE':'cuda','RAG_RERANKER_DEVICE':'cuda','SSAS_EMBEDDING_DEVICE':'cuda','HF_HOME':str(ROOT/'.ai-cache'),'OLLAMA_BASE_URL':config['ollama_base_url'],'OLLAMA_MODEL':config.get('ollama_model','nemotron-3.5-lightning:latest'),'SSAS_LINE_LOG_PATH':str(ROOT/'logs/gdbus-line.log')})
(ROOT/'logs').mkdir(exist_ok=True)
for file,port,label in [('qiguan_ragmain.py',5174,'rag'),('qiguan_line.py',5175,'line')]:
    with socket.socket() as sock:
        if sock.connect_ex(('127.0.0.1',port))==0:
            print(f'{label}: port {port} is already listening');continue
    with (ROOT/'logs'/f'gdbus-{label}.log').open('ab') as log:
        child=subprocess.Popen([str(ROOT/'.venv-ai/bin/python'),'-u',str(ROOT/file),'--ini',str(ROOT/'gdbus.json'),'--port',str(port)],cwd=ROOT,env=env,stdin=subprocess.DEVNULL,stdout=log,stderr=log,start_new_session=True)
    (ROOT/'logs'/f'gdbus-{label}.pid').write_text(str(child.pid))
    print(f'{label}: started PID {child.pid} on {port}')
