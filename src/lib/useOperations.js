import {useQuery} from '@tanstack/react-query';
function usePublicData(kind,label){return useQuery({queryKey:['gd-public',kind],queryFn:async({signal})=>{const r=await fetch('/api/'+kind,{signal,cache:'no-store'});if(!r.ok){const error=new Error(label+'載入失敗（HTTP '+r.status+'），請稍後再試。');error.status=r.status;throw error}const data=await r.json();if(!Array.isArray(data))throw new Error(label+'回應格式不正確，請重新載入。');return data},retry:false,refetchInterval:query=>query.state.status==='error'?false:5000,refetchOnWindowFocus:false,refetchOnReconnect:false,retryOnMount:false,staleTime:0})}
export function useRoutes(){return usePublicData('routes','路線資料')}
export function useStops(){return usePublicData('stops','站牌資料')}
