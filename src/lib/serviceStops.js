// Customer-service options come only from the public PostgreSQL-backed APIs.
const pending = new Map();
export function loadServiceData(path) {
  if (!pending.has(path)) {
    const request = fetch('/api/' + path).then(async response => {
      if (!response.ok) throw new Error('資料庫資料載入失敗，請重試');
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('資料格式不正確');
      return rows;
    }).finally(() => pending.delete(path));
    pending.set(path, request);
  }
  return pending.get(path);
}
export function stopsForRoute(rows, route) {
  // Match passenger-facing route NAME, never confuse it with an internal code.
  return rows.filter(s => !route || s.routes.some(r => r.name === route))
    .map(s => ({...s, stop_name:s.name, stop_order:null}));
}
export function normalizeStopSearch(value) {
  return String(value || '').normalize('NFKC').toLowerCase().replace(/臺/g,'台').replace(/[\s()（）·、,，.。-]/g,'');
}
function subsequence(needle, haystack) {
  let i=0;
  for (const c of haystack) if (c===needle[i]) i++;
  return i===needle.length;
}
export function searchStops(stops, query) {
  const terms=String(query || '').trim().split(/\s+/).filter(Boolean).map(normalizeStopSearch);
  if (!terms.length) return stops;
  return stops.map(stop=>{
    const name=normalizeStopSearch(stop.stop_name);
    const extra=normalizeStopSearch([stop.addr,stop.stop_code,stop.english_name].filter(Boolean).join(' '));
    let score=0;
    for(const term of terms) {
      if(name===term) continue;
      if(name.includes(term)) score+=1;
      else if(extra.includes(term)) score+=2;
      else if(term.length>=2 && subsequence(term,name)) score+=3+(name.length-term.length)/100;
      else return null;
    }
    return {stop,score};
  }).filter(Boolean).sort((a,b)=>a.score-b.score).map(item=>item.stop);
}
