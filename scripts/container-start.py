import os,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
(ROOT/'logs').mkdir(exist_ok=True)
pathlib.Path('/tmp/gdbus-runtime').mkdir(mode=0o700,exist_ok=True)
os.environ.setdefault('GDBUS_MANAGE_GATEWAY','true')
python=str(ROOT/'.venv-ai/bin/python')
os.execv(python,[python,'-m','supervisor.supervisord','-c',str(ROOT/'deploy/supervisord.conf')])
