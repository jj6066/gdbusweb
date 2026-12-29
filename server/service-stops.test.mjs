import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchStops,stopsForRoute} from '../src/lib/serviceStops.js';
const stops=[
 {id:1,name:'高雄車站（建國路）',stop_name:'高雄車站（建國路）',routes:[{name:'12',code:'123'}]},
 {id:2,name:'臺灣大道',stop_name:'臺灣大道',routes:[{name:'12(延駛飛機路)',code:'12'}]},
 {id:3,name:'市政府',stop_name:'市政府',english_name:'City Hall',addr:'中山路100號',routes:[]},
];
test('站牌模糊搜尋：部分名稱、跳字、全半形、臺台、空格、英文與地址',()=>{
 for(const q of ['雄車','高雄站','高雄 車站','高雄車站(建國路)']) assert.deepEqual(searchStops(stops,q).map(s=>s.id),[1]);
 assert.equal(searchStops(stops,'台灣')[0].id,2);
 assert.equal(searchStops(stops,'ＣＩＴＹ')[0].id,3);
 assert.equal(searchStops(stops,'中山路')[0].id,3);
 assert.equal(searchStops(stops,'不存在的站牌').length,0);
 assert.equal(searchStops(stops,'').length,3);
});
test('只依資料庫路線名稱關聯，不誤用內部代碼、不合併延駛線',()=>{
 assert.deepEqual(stopsForRoute(stops,'12').map(s=>s.id),[1]);
 assert.deepEqual(stopsForRoute(stops,'12(延駛飛機路)').map(s=>s.id),[2]);
 assert.deepEqual(stopsForRoute(stops,'未知路線'),[]);
 assert.equal(stopsForRoute(stops,'').length,3);
});
