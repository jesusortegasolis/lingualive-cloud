import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import url from 'url';

function toBinaryFrame(d){
  if (Buffer.isBuffer(d)) return d;
  try{ const j=JSON.parse(d.toString()); if(j?.type==='audio' && j.audio) return Buffer.from(j.audio,'base64'); }catch{}
  return d;
}

export function makeRealtimeProxy(_server, req, socket, head){
  const { query } = url.parse(req.url, true);
  const provider = (query.provider || 'deepgram').toString();
  const wss = new WebSocketServer({ noServer: true });
  wss.handleUpgrade(req, socket, head, (wsClient) => {
    let upstream;
    if (provider==='deepgram') {
      const key=process.env.DEEPGRAM_API_KEY; if(!key) return wsClient.close(1011,'Missing DEEPGRAM_API_KEY');
      upstream=new WebSocket('wss://api.deepgram.com/v1/listen',{ headers:{ Authorization:`Token ${key}` } });
      upstream.on('open',()=>{
        upstream.send(JSON.stringify({ type:'settings', encoding:'linear16', sample_rate:16000, channels:1, interim_results:true }));
        wsClient.send(JSON.stringify({ type:'ready', provider }));
      });
    } else if (provider==='openai') {
      const key=process.env.OPENAI_REALTIME_API_KEY; if(!key) return wsClient.close(1011,'Missing OPENAI_REALTIME_API_KEY');
      upstream=new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview',{ headers:{ Authorization:`Bearer ${key}` } });
      upstream.on('open',()=>wsClient.send(JSON.stringify({ type:'ready', provider })));
    } else return wsClient.close(1008,'Unknown provider');
    upstream.on('message',(d)=>wsClient.send(d));
    upstream.on('close',()=>wsClient.close());
    upstream.on('error',(e)=>wsClient.close(1011,e.message));
    wsClient.on('message',(d)=>{ const frame=toBinaryFrame(d); if(upstream.readyState===1) upstream.send(frame); });
    wsClient.on('close',()=>upstream.close());
  });
}
