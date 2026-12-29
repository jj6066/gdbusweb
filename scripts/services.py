import os,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
os.environ.setdefault('GDBUS_MANAGE_GATEWAY','true')
from supervisor.supervisorctl import main
main(['-c',str(ROOT/'deploy/supervisord.conf')]+(sys.argv[1:] or ['status']))
