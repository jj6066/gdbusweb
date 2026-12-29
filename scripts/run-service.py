import os,sys,json,pathlib,shutil
ROOT=pathlib.Path(__file__).resolve().parents[1]
os.chdir(ROOT)
kind=sys.argv[1]
config=json.loads((ROOT/'gdbus.json').read_text())
os.environ.update({'RAG_EMBEDDING_DEVICE':'cuda','RAG_RERANKER_DEVICE':'cuda','SSAS_EMBEDDING_DEVICE':'cuda','HF_HOME':str(ROOT/'.ai-cache'),'OLLAMA_BASE_URL':config['ollama_base_url'],'OLLAMA_MODEL':config.get('ollama_model','nemotron-3.5-lightning:latest'),'SSAS_LINE_LOG_PATH':str(ROOT/'logs/gdbus-line.log')})
os.environ['SSAS_LINE_HOST'] = '127.0.0.1'
node=shutil.which('node') or '/usr/bin/node'
commands={'api':[node,'server/gdserver.mjs'],'front':[node,'node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5173','--strictPort'],'admin':[node,'node_modules/vite/bin/vite.js','--config','vite.admin.config.js','--host','127.0.0.1','--port','5172','--strictPort'],'rag':[sys.executable,'-u','qiguan_ragmain.py','--ini','gdbus.json','--port','5174'],'line':[sys.executable,'-u','qiguan_line.py','--ini','gdbus.json','--port','5175'],'gateway':['openclaw','gateway','run','--port','18789','--bind','lan']}
command=commands[kind]
os.execvpe(command[0],command,os.environ)
