import React,{useEffect,useId,useState,useRef} from 'react';
import {searchStops} from '../../lib/serviceStops.js';

// Search text is not a station value. Only an explicit database option is saved.
// Plain elements/styles allow the same accessible control in front and admin apps.
export default function StopField({label,stops=[],loading=false,error='',retry,value='',onChange,disabled=false,isElderly=false}) {
  const id=useId(),listId=id+'-options';
  const clearing=useRef(false);
  const [query,setQuery]=useState(value),[open,setOpen]=useState(false),[active,setActive]=useState(-1);
  useEffect(()=>{if(clearing.current){clearing.current=false;return;}setQuery(value);setActive(-1);},[value]);
  const matches=searchStops(stops,query),visible=matches.slice(0,50);
  const choose=stop=>{onChange(stop.stop_name);setQuery(stop.stop_name);setOpen(false);setActive(-1);};
  return <div style={{position:'relative',minWidth:0}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
    <label htmlFor={id} style={{display:'block',marginBottom:8,fontSize:isElderly?18:14}}>{label}</label>
    <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
      aria-activedescendant={open&&active>=0?id+'-'+active:undefined} autoComplete="off" disabled={disabled}
      value={query} placeholder="輸入部分站名搜尋，再點選站牌" maxLength={100}
      style={{width:'100%',boxSizing:'border-box',border:'1px solid #cbd5e1',borderRadius:12,padding:'10px 12px',background:'#fff',fontSize:isElderly?18:14,minHeight:isElderly?56:44}}
      onFocus={()=>setOpen(true)}
      onChange={e=>{const text=e.target.value;if(value){clearing.current=true;onChange('');}setQuery(text);setOpen(true);setActive(-1);}}
      onKeyDown={e=>{
        if(e.key==='Escape'){setOpen(false);return;}
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(i=>visible.length?(e.key==='ArrowDown'?Math.min(i+1,visible.length-1):Math.max(i-1,0)):-1);}
        if(e.key==='Enter'&&open){e.preventDefault();if(active>=0&&visible[active])choose(visible[active]);}
      }}/>
    {open&&<div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:60,background:'white',border:'1px solid #cbd5e1',borderRadius:8,boxShadow:'0 8px 24px #0002',maxHeight:280,overflowY:'auto'}}>
      <div role="status" style={{padding:10,fontSize:13,color:'#475569'}}>{loading?'正在讀取資料庫站牌…':error||(!matches.length?'查無符合的資料庫站牌；可改用部分站名搜尋。':`找到 ${matches.length} 筆${matches.length>50?'，先顯示 50 筆，請縮小搜尋範圍':''}`)}</div>
      {error&&retry&&<button type="button" onClick={retry}>重新載入站牌</button>}
      <div id={listId} role="listbox" aria-label={label+'搜尋結果'}>
        {!loading&&!error&&visible.map((s,i)=><button key={s.id??s.stop_key??s.stop_name} id={id+'-'+i} type="button" role="option" aria-selected={active===i}
          onMouseDown={e=>e.preventDefault()} onClick={()=>choose(s)}
          style={{display:'block',width:'100%',textAlign:'left',border:0,padding:'10px 12px',cursor:'pointer',background:active===i?'#dbeafe':'white',color:'#0f172a',fontSize:isElderly?18:14}}>
          <span>{s.stop_name}</span><small style={{display:'block',color:'#64748b'}}>{[s.addr,s.stop_code&&`站牌代碼 ${s.stop_code}`,`站牌編號 ${s.id??s.stop_key??''}`].filter(Boolean).join(' · ')}</small>
        </button>)}
      </div>
    </div>}
    <small style={{display:'block',marginTop:5,color:error?'#b91c1c':'#64748b'}}>{error|| (query&&!value?'請從搜尋結果點選正式站牌；未選取不會當作站牌送出。':'站牌來源：資料庫。可搜尋部分站名，或留空於說明補充位置。')}</small>
  </div>;
}
