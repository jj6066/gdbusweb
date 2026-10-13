import {useQuery} from '@tanstack/react-query';
export function useStations(){return useQuery({queryKey:['gd-depots'],queryFn:async()=>{const r=await fetch('/api/depots');if(!r.ok)throw new Error('站場資料載入失敗');return r.json()},refetchInterval:5000,refetchOnWindowFocus:true,staleTime:0})}
