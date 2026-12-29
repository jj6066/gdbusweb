export async function caseRequest(path, body) {
  const response = await fetch('/api/cases'+path, {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
  });
  const result = await response.json().catch(()=>({error:'客服服務回應異常，請稍後再試'}));
  if (!response.ok) throw new Error(result.error || '客服服務暫時無法使用');
  return result;
}
