import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
test('標準答案驗證、公開狀態、權限、日誌及重啟後不重複匯入',async()=>{
const dir=await mkdtemp(path.resolve('logs/faq-test-')),dbPath=path.join(dir,'test.db');let child,base;
async function start(){child=spawn(process.execPath,['server/gdserver.mjs'],{env:{...process.env,GD_DB:dbPath,GD_PORT:'0',GD_UPLOAD_DIR:path.join(dir,'uploads')},stdio:['ignore','pipe','pipe']});base=await new Promise((resolve,reject)=>{let errors='';child.stderr.on('data',s=>errors+=s);child.stdout.on('data',s=>{const m=s.toString().match(/ready on (\d+)/);if(m)resolve('http://127.0.0.1:'+m[1])});child.on('exit',()=>reject(Error(errors)))})}
const stop=async()=>{const exited=once(child,'exit');child.kill();await exited};
const call=async(p,method='GET',body,token)=>{const r=await fetch(base+'/api'+p,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}};
try{await start();const seed=await call('/faqs');assert.equal(seed.status,200);assert.equal(seed.data.length,30);assert.equal((await call('/admin/faqs')).status,401);const token=(await call('/login','POST',{account:'admin',password:'admin'})).data.token;
const draft={type:'fare_card',question:'測試問題',answer:'測試答案',sort:0,active:0};const created=await call('/admin/faqs','POST',draft,token);assert.equal(created.status,200);const id=created.data.id;assert.ok(!(await call('/faqs')).data.some(f=>f.id===id));
assert.equal((await call('/admin/faqs/'+id,'PUT',{...draft,answer:''},token)).status,400);assert.equal((await call('/admin/faqs/'+id,'PUT',{...draft,sort:-1},token)).status,400);assert.equal((await call('/admin/faqs/'+id,'PUT',{...draft,type:'bad'},token)).status,400);
assert.equal((await call('/admin/faqs/'+id,'PUT',{...draft,question:'更新問題',answer:'更新答案',active:1},token)).status,200);const published=(await call('/faqs')).data;assert.equal(published[0].id,id);assert.equal(published[0].answer,'更新答案');assert.ok(!('created_at' in published[0]));
assert.equal((await call('/admin/faqs/'+id,'DELETE',null,token)).status,200);assert.equal((await call('/admin/faqs/'+id,'GET',null,token)).status,404);await call('/admin/faqs/'+seed.data[0].id,'DELETE',null,token);assert.ok((await call('/logs','GET',null,token)).data.some(l=>l.module==='faq'&&l.action==='update'));
await stop();await start();assert.equal((await call('/faqs')).data.length,29);const db=new DatabaseSync(dbPath,{readOnly:true});assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode,'delete');assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');db.close();
}finally{if(child?.exitCode===null)await stop();await rm(dir,{recursive:true,force:true})}
});
