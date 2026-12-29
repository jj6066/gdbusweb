import {useEffect,useState} from 'react';
import {loadServiceData,stopsForRoute} from '../lib/serviceStops.js';

export function useServiceRoutes() {
  const [routes,setRoutes]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
  useEffect(()=>{
    let alive=true;
    loadServiceData('routes').then(rows=>{if(alive)setRoutes(rows.map(r=>({id:r.name,name:r.name,databaseId:r.id})));})
      .catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});
    return()=>{alive=false;};
  },[]);
  return {routes,loading,error};
}
export function useCaseStops(route) {
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let alive=true;
    setLoading(true);setError('');
    loadServiceData('stops').then(data=>{if(alive)setRows(data);})
      .catch(e=>{if(alive){setRows([]);setError(e.message);}}).finally(()=>{if(alive)setLoading(false);});
    return()=>{alive=false;};
  },[attempt]);
  return {stops:stopsForRoute(rows,route),loading,error,retry:()=>setAttempt(n=>n+1)};
}
