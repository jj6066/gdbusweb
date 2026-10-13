import {useQuery} from '@tanstack/react-query';
export function useNotices(){return useQuery({queryKey:['gd-notices'],queryFn:async()=>{const r=await fetch('/api/notices');if(!r.ok)throw new Error('公告載入失敗');return r.json()},refetchInterval:5000,refetchOnWindowFocus:true,staleTime:0})}
