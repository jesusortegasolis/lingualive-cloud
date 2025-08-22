import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import http from 'http';
import { WebSocketServer } from 'ws';
import { initDB } from './lib/db.js';
import authRouter, { authMiddleware } from './routes/auth.js';
import orgRouter from './routes/org.js';
import translateRouter from './routes/translate.js';
import ocrRouter from './routes/ocr.js';
import languagesRouter from './routes/languages.js';
import dataRouter from './routes/data.js';
import billingRouter from './routes/billing.js';
import { makeRealtimeProxy } from './realtime/proxy.js';

const db = initDB();
const app = express();
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '25mb' }));

const limiter = rateLimit({ windowMs: 60_000, max: 600 });
app.use(limiter);

app.get('/', (_req, res) => res.json({ ok:true, name:'LinguaLive Ultimate v6', time:new Date().toISOString() }));

app.use('/auth', authRouter(db));
app.use('/org', authMiddleware, orgRouter(db));
app.use('/translate', translateRouter);
app.use('/ocr', ocrRouter);
app.use('/languages', languagesRouter);
app.use('/data', authMiddleware, dataRouter(db));
app.use('/billing', authMiddleware, billingRouter());

// Admin dashboard
app.get('/admin', (_req,res)=>{
  res.setHeader('Content-Type','text/html');
  res.end(`<!doctype html><meta charset="utf-8"><title>Admin</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <div style="max-width:980px;margin:20px auto;font-family:sans-serif">
    <h1>LinguaLive Admin</h1>
    <canvas id="c1" height="120"></canvas>
  </div>
  <script>
    async function load(){
      const r=await fetch('/metrics'); const m=await r.json();
      const ctx=document.getElementById('c1');
      new Chart(ctx,{type:'bar',data:{labels:['Uptime','Messages','Calls'],datasets:[{label:'Stats',data:[m.uptime,m.messages,m.calls]}]}});
    } load();
  </script>`);
});
const metrics={start:Date.now(),messages:0,calls:0};
app.get('/metrics',(_req,res)=>{ const uptime=Math.round((Date.now()-metrics.start)/1000); res.json({uptime,messages:metrics.messages,calls:metrics.calls}); });

const server = http.createServer(app);
const port = process.env.PORT || 3000;
server.listen(port, () => console.log('LinguaLive server http://localhost:'+port));

// WS signaling and E2E relay
const rooms = new Map();
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade',(req,socket,head)=>{
  if (req.url.startsWith('/socket')) {
    wss.handleUpgrade(req, socket, head, (ws)=>wss.emit('connection', ws, req));
  } else if (req.url.startsWith('/realtime')) {
    makeRealtimeProxy(server, req, socket, head);
  } else socket.destroy();
});
function joinRoom(id, ws){ if(!rooms.has(id)) rooms.set(id,new Set()); rooms.get(id).add(ws); ws._room=id; }
function leaveRoom(ws){ const id=ws._room; if(!id) return; const set=rooms.get(id); if(!set) return; set.delete(ws); if(!set.size) rooms.delete(id); }
wss.on('connection',(ws)=>{
  ws.on('message',(raw)=>{
    let msg; try{ msg=JSON.parse(raw.toString()) }catch{ return }
    if (msg.type==='join'){ joinRoom(msg.room, ws); ws.send(JSON.stringify({ type:'joined', room: msg.room })); return; }
    if (msg.type==='signal'){ const set=rooms.get(ws._room)||new Set(); for(const p of set) if(p!==ws&&p.readyState===1) p.send(JSON.stringify({ type:'signal', data: msg.data })); return; }
    if (msg.type==='chat'){ const set=rooms.get(ws._room)||new Set(); for(const p of set) if(p.readyState===1) p.send(JSON.stringify({ type:'chat', data: msg.data })); return; }
  });
  ws.on('close',()=>leaveRoom(ws));
});
