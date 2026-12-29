export async function api(path,options={}){const token=sessionStorage.getItem('gd_token');const response=await fetch('/api'+path,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...options.headers}});const result=await response.json();if(!response.ok){if(response.status===401&&path!=='/login')window.dispatchEvent(new Event('gd-logout'));throw new Error(result.error||'操作失敗')}return result}
export const roles={admin:'系統管理者',staff:'員工',lead:'主管'};
export const states={draft:'草稿',scheduled:'已排程',published:'已發布',offline:'已下架',archived:'已封存'};
export const fmt=value=>value?new Date(value).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'—';
export const localDate=value=>value?new Date(new Date(value).getTime()+8*3600000).toISOString().slice(0,16):'';
export const iso=value=>value?new Date(value+':00+08:00').toISOString():null;
export async function fileData(file){if(file.size>5*1024*1024)throw new Error('每個附件須小於 5 MB');return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({name:file.name,data:r.result.split(',')[1]});r.onerror=()=>reject(new Error('讀取檔案失敗'));r.readAsDataURL(file)})}

export const logModules={case:'客服管理',faq:'標準答案管理',depot:'站場管理',stop:'站牌管理',timetable:'時刻表範本',route:'路線管理',staff:'員工管理',notice:'公告管理',op_log:'操作日誌',login_log:'登入紀錄'};
export const logActions={copy:'複製',import:'匯入範本',create:'新增',update:'修改',published:'發布',publish:'發布',scheduled:'排程發布',offline:'下架',archived:'封存',delete:'刪除',export:'匯出',password:'修改密碼',failed:'操作失敗',login:'登入',logout:'登出'};
