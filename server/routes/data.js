import express from 'express';
import { randomUUID } from 'crypto';
export default function dataRouter(db){
  const r=express.Router();
  r.get('/conversations', (req,res)=>{
    const rows=db.prepare('SELECT * FROM conversations WHERE user_id=? ORDER BY created_at DESC').all(req.user.id);
    res.json(rows);
  });
  r.post('/conversations', (req,res)=>{
    const id=randomUUID(); const created_at=new Date().toISOString();
    db.prepare('INSERT INTO conversations (id,user_id,title,created_at) VALUES (?,?,?,?)').run(id,req.user.id,req.body?.title||'Conversación',created_at);
    res.json({ id, created_at });
  });
  r.post('/messages', (req,res)=>{
    const { conversation_id, role, source_lang, target_lang, original_text, translated_text }=req.body||{};
    const id=randomUUID(); const created_at=new Date().toISOString();
    db.prepare('INSERT INTO messages (id,conversation_id,role,source_lang,target_lang,original_text,translated_text,created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(id, conversation_id, role||'user', source_lang, target_lang, original_text, translated_text, created_at);
    res.json({ id, created_at });
  });
  r.get('/phrasebook',(req,res)=>{
    const rows=db.prepare('SELECT * FROM phrasebook WHERE user_id=? ORDER BY created_at DESC').all(req.user.id); res.json(rows);
  });
  r.post('/phrasebook',(req,res)=>{
    const id=randomUUID(); const created_at=new Date().toISOString();
    const { source_lang,target_lang,source_text,translated_text }=req.body||{};
    db.prepare('INSERT INTO phrasebook (id,user_id,source_lang,target_lang,source_text,translated_text,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, req.user.id, source_lang,target_lang,source_text,translated_text, created_at);
    res.json({ id, created_at });
  });
  return r;
}
