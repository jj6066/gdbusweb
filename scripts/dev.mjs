import {spawn} from 'node:child_process';
import {mkdirSync,openSync,closeSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [major,minor]=process.versions.node.split('.').map(Number);
if(major<22||(major===22&&minor<13)){console.error('需要 Node.js 22.13 或更新版本（建議 Node.js 24）。');process.exit(1)}
const health=async()=>{try{return (await fetch('http://127.0.0.1:5171/api/health',{signal:AbortSignal.timeout(800)})).ok}catch{return false}};
if(!await health()){
 mkdirSync(path.join(root,'logs'),{recursive:true});
 const fd=openSync(path.join(root,'logs/api.log'),'a');
 const api=spawn(process.execPath,['server/gdserver.mjs'],{cwd:root,detached:true,stdio:['ignore',fd,fd]});api.unref();closeSync(fd);
 for(let i=0;i<30&&!await health();i++)await new Promise(r=>setTimeout(r,200));
 if(!await health()){console.error('API 無法啟動，請查看 logs/api.log');process.exit(1)}
}
const mode=process.argv[2]||'front';
const configs=mode==='all'?[[],['--config','vite.admin.config.js']]:[mode==='admin'?['--config','vite.admin.config.js']:[]];
const servers=configs.map(args=>spawn(process.execPath,['node_modules/vite/bin/vite.js',...args],{cwd:root,stdio:'inherit'}));
let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;for(const child of servers)child.kill();process.exitCode=code}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
for(const child of servers)child.on('exit',code=>stop(code||0));
// The shared API stays alive when either UI stops, so the other UI remains usable.
