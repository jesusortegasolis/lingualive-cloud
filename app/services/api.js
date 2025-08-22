import AsyncStorage from '@react-native-async-storage/async-storage';
const HOST = process.env.EXPO_PUBLIC_API_HOST || 'http://localhost:3000';
async function authHeaders(){ const t=await AsyncStorage.getItem('token'); return t?{ 'Authorization':`Bearer ${t}` }:{}; }

export async function login({ email, password }){
  const r=await fetch(`${HOST}/auth/login`,{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ email,password }) }); if(!r.ok) throw new Error('login'); const j=await r.json(); await AsyncStorage.setItem('token', j.token); return j;
}
export async function register({ email, password, display_name }){
  const r=await fetch(`${HOST}/auth/register`,{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ email,password,display_name }) }); if(!r.ok) throw new Error('register'); const j=await r.json(); await AsyncStorage.setItem('token', j.token); return j;
}
export async function translate({ text, source='auto', target='en', glossary=[] }){
  const r=await fetch(`${HOST}/translate`,{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ text, source, target, glossary }) }); if(!r.ok) throw new Error('translate'); return r.json();
}
export async function ocr({ imageBase64, target='en' }){
  const r=await fetch(`${HOST}/ocr`,{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ imageBase64, target }) }); if(!r.ok) throw new Error('ocr'); return r.json();
}
export async function glossary(orgId){ const r=await fetch(`${HOST}/org/${orgId}/glossary`,{ headers: await authHeaders() }); if(!r.ok) throw new Error('glossary'); return r.json(); }
export async function addGlossary(orgId, entry){ const r=await fetch(`${HOST}/org/${orgId}/glossary`,{ method:'POST', headers:{'Content-Type':'application/json', ...(await authHeaders()) }, body: JSON.stringify(entry) }); if(!r.ok) throw new Error('addGlossary'); return r.json(); }

export function socket(){ return new WebSocket(HOST.replace('http','ws') + '/socket'); }
export function realtime(provider='deepgram'){ return new WebSocket(HOST.replace('http','ws') + `/realtime?provider=${provider}`); }
