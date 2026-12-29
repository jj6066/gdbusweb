import {test} from 'node:test';
import assert from 'node:assert/strict';
import {db} from './pg.mjs';
import {caseHandler,ensureCaseSchema,validateCase,validateAttachments} from './cases.mjs';

const sample = {case_type:'CP',contact_name:'測試乘客',contact_phone:'0912-345-678',description:'測試描述'};
test('客服欄位與附件驗證',()=>{
  assert.equal(validateCase(sample).contact_phone,'0912345678');
  assert.throws(()=>validateCase({...sample,case_type:'fake'}));
  assert.throws(()=>validateCase({...sample,contact_phone:''}));
  assert.throws(()=>validateAttachments([{mime_type:'text/html',data:'QQ==',file_name:'x.html'}]));
  assert.throws(()=>validateAttachments(Array(6).fill({})));
});
test('PostgreSQL 客服完整流程（隔離 schema，測試結束全部 rollback）',async()=>{
  const rollback = new Error('TEST_ROLLBACK');
  try {
    await db.transaction(async()=>{
      const schema='case_test_'+process.pid;
      await db.query(`CREATE SCHEMA ${schema}`);
      await db.query(`SET LOCAL search_path TO ${schema}`);
      await ensureCaseSchema(db);
      const logs=[];
      const handler=caseHandler({db,tx:fn=>fn(),log:async(...args)=>logs.push(args)});
      const user={name:'測試客服',account:'test',pwd_reset:false};
      async function call(p,method='GET',body={},staff=null) {
        let output;
        const res={writeHead:(status,headers)=>{output={status,headers}},end:data=>{output.data=data}};
        await handler({p:'/api'+p,req:{method},res,user:staff,ip:'test',readBody:async()=>body,send:(data,status=200)=>{output={data,status}}});
        return output;
      }
      await assert.rejects(call('/admin/cases'),e=>e.status===401);
      await assert.rejects(call('/admin/cases','GET',{}, {...user,pwd_reset:true}),e=>e.status===403);
      const attachment={file_name:'test.pdf',mime_type:'application/pdf',data:Buffer.from('%PDF-1.4\ntest').toString('base64')};
      const created=await call('/cases','POST',{...sample,status:'已結案',note:'不要洩漏',attachments:[attachment]});
      assert.equal(created.status,201);
      assert.match(created.data.case_number,/^CP-\d{8}-[A-F0-9]{12}$/);
      const list=await call('/admin/cases','GET',{},user);assert.equal(list.data.length,1);
      const record=list.data[0];assert.equal(record.status,'已收到案件');assert.equal(record.note,'');
      await assert.rejects(call('/cases/track','POST',{case_number:record.case_number}),e=>e.status===400);
      assert.deepEqual((await call('/cases/track','POST',{case_number:record.case_number,contact_phone:'0987654321'})).data,[]);
      let tracked=(await call('/cases/track','POST',{case_number:record.case_number.toLowerCase(),contact_phone:sample.contact_phone})).data[0];
      assert.ok(tracked);assert.ok(!tracked.contact_phone.includes('345'));assert.ok(!('attachments' in tracked));assert.ok(!('history' in tracked));assert.ok(!('note' in tracked));
      assert.equal((await call('/cases/recover','POST',{contact_name:'測',contact_phone:sample.contact_phone})).data.length,0);
      assert.equal((await call('/cases/recover','POST',sample)).data.length,1);
      const update={status:'已回覆',owner:'客服',note:'internal secret',reply_message:'已處理您的問題',version:1};
      await assert.rejects(call('/admin/cases/'+record.id,'PUT',{...update,reply_message:''},user),e=>e.status===400);
      const updated=await call('/admin/cases/'+record.id,'PUT',update,user);
      assert.equal(updated.data.version,2);assert.equal(updated.data.history.length,2);
      await assert.rejects(call('/admin/cases/'+record.id,'PUT',update,user),e=>e.status===409);
      tracked=(await call('/cases/track','POST',{case_number:record.case_number,contact_phone:sample.contact_phone})).data[0];
      assert.equal(tracked.reply_message,update.reply_message);assert.ok(!JSON.stringify(tracked).includes('internal secret'));
      const path=record.attachments[0].file_url.replace('/api','');
      await assert.rejects(call(path),e=>e.status===401);
      const download=await call(path,'GET',{},user);assert.equal(download.data.toString(),'%PDF-1.4\ntest');
      assert.equal(logs.length,1);
      const another=await call('/admin/cases','POST',{...sample,case_type:'LF'},user);assert.equal(another.data.case_source,'backend');assert.notEqual(another.data.case_number,record.case_number);
      for (const case_type of ['CP','LB','LF','RF']) {
        for (const direction of ['', '往高雄車站，自由輸入']) {
          const result=await call('/cases','POST',{...sample,case_type,bus_direction:direction,bus_direction_label:direction,vehicle_number:'TEST-1229',charged_amount:'30'});
          const saved=(await call('/admin/cases','GET',{},user)).data.find(c=>c.case_number===result.data.case_number);
          assert.equal(saved.bus_direction,direction);
          assert.equal(saved.bus_direction_label,direction);
          assert.equal(saved.vehicle_number,'TEST-1229');
          assert.equal(saved.charged_amount,'30');
        }
      }
      throw rollback;
    });
  } catch(error) { if(error!==rollback)throw error; }
  finally { await db.close(); }
});
