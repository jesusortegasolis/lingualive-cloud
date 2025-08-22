import http from 'k6/http'; import { check } from 'k6';
export default function(){
  const res=http.post('http://localhost:3000/translate', JSON.stringify({ text:'hola', target:'en' }), { headers:{'Content-Type':'application/json'} });
  check(res, { 'status 200': (r)=>r.status===200 });
}