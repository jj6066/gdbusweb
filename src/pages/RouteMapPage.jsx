import React from 'react';
import {Link,useParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {ArrowLeft,Bus} from 'lucide-react';
import RouteMap from '@/components/routes/RouteMap';
export default function RouteMapPage(){const {id}=useParams();const {data,isLoading,error}=useQuery({queryKey:['gd-route',id],queryFn:async()=>{const r=await fetch('/api/routes/'+id);if(!r.ok)throw new Error('找不到啟用中的路線');return r.json()},retry:false});return <div className="w-full px-3 sm:px-5 py-3 space-y-3"><Link to={'/route-info/'+id} className="inline-flex items-center gap-2 text-primary"><ArrowLeft size={16}/>路線資訊</Link>{isLoading?<p className="text-center p-12">路線資料載入中…</p>:error?<p role="alert">{error.message}</p>:<><section className="bg-white border rounded-xl px-4 py-3"><h1 className="flex items-center gap-3 text-xl font-bold"><Bus className="text-primary"/>{data.code}{data.name!==data.code&&<> · {data.name}</>} 路線地圖</h1><p className="text-sm text-muted-foreground mt-1">所屬站場：{data.depot}</p></section><RouteMap stops={data.stops} expanded/></>}</div>}
