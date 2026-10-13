import React,{useState,useEffect} from 'react';
import {Link} from 'react-router-dom';
import {ChevronLeft,ChevronRight,Megaphone,Pause,Play} from 'lucide-react';
import {useNotices} from '@/lib/useNotices';
export default function HeroBannerSlider(){
 const {data=[],isLoading,error}=useNotices();
 const slides=data.filter(n=>n.banner&&n.image).sort((a,b)=>a.sort-b.sort||b.id-a.id).slice(0,5);
 const [index,setIndex]=useState(0),[playing,setPlaying]=useState(true);
 const key=slides.map(n=>n.id).join(','),count=slides.length;
 useEffect(()=>{setIndex(0)},[key]);
 useEffect(()=>{if(!playing||count<2)return;const timer=setTimeout(()=>setIndex(i=>(i+1)%count),5000);return()=>clearTimeout(timer)},[playing,index,count,key]);
 const move=step=>setIndex(i=>(i+step+count)%count);
 const slide=slides[index%count];
 if(!slide)return <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-900 to-blue-600 text-white p-6 text-center"><Megaphone className="w-12 h-12 mb-5 opacity-70"/><h2 className="text-xl font-bold">重要公告</h2><p className="text-sm mt-3 opacity-80">{isLoading?'重要公告載入中…':error?'公告暫時無法載入':'目前沒有重要公告'}</p></div>;
 return <section className="relative w-full h-full bg-blue-950 flex flex-col" aria-label="重要公告輪播" aria-roledescription="輪播">
 <div className="relative flex-1 min-h-0"><div className="absolute top-4 left-4 z-10 rounded bg-black/45 px-3 py-1.5 text-sm font-semibold text-white pointer-events-none">重要公告</div><Link to={'/announcements/'+slide.slug} className="block absolute inset-0"><img src={slide.image} alt={slide.title} className="w-full h-full object-cover"/><div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent"/><div className="absolute bottom-5 left-5 right-5"><span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">{slide.category}</span><h3 className="text-lg font-semibold text-white mt-3">{slide.title}</h3><p className="text-sm text-white/90 mt-2 line-clamp-2">{slide.summary}</p></div></Link></div>
 <div className="shrink-0 flex flex-wrap items-center justify-center gap-2 px-2 py-2 bg-blue-950 text-white" aria-label="輪播控制">
 <button type="button" aria-label="上一則重要公告" disabled={count<2} onClick={()=>move(-1)} className="p-2 rounded-full hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"><ChevronLeft size={18}/></button>
 <div className="flex gap-1 items-center">{slides.map((s,i)=><button type="button" key={s.id} aria-label={'第 '+(i+1)+' 則重要公告'} aria-current={i===index%count?'true':undefined} onClick={()=>setIndex(i)} className="p-2 rounded focus-visible:ring-2 focus-visible:ring-white"><span className={'block h-2 rounded-full '+(i===index%count?'w-5 bg-white':'w-2 bg-white/50')}/></button>)}</div>
 <button type="button" aria-label="下一則重要公告" disabled={count<2} onClick={()=>move(1)} className="p-2 rounded-full hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"><ChevronRight size={18}/></button>
 <button type="button" aria-label={playing?'停止自動輪播':'開始自動輪播'} aria-pressed={!playing} disabled={count<2} onClick={()=>setPlaying(v=>!v)} className="inline-flex gap-1 items-center px-3 py-2 rounded-full bg-white/10 hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40">{playing?<Pause size={15}/>:<Play size={15}/>}<span className="text-xs">{playing?'停止':'播放'}</span></button>
 <span className="text-xs text-white/70">{index%count+1} / {count}</span>
 </div></section>
}
