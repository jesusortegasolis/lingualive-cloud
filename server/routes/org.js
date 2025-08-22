import express from 'express';
import { randomUUID } from 'crypto';
export default function orgRouter(db){
  const r=express.Router();
  r.post('/',(req,res)=>{
    const { name }=req.body||{}; if(!name) return res.status(400).json({ error:'Missing name' });
    const id=randomUUID(); const created_at=new Date().toISOString();
    db.prepare('INSERT INTO organizations (id,name,owner_id,created_at) VALUES (?,?,?,?)').run(id,name,req.user.id,created_at);
    db.prepare('INSERT INTO org_members (org_id,user_id,role) VALUES (?,?,?)').run(id,req.user.id,'owner');
    res.json({ id,name,created_at });
  });
  r.post('/:org/glossary',(req,res)=>{
    const { source_lang,target_lang,source_term,target_term }=req.body||{};
    const id=randomUUID(); const created_at=new Date().toISOString();
    db.prepare('INSERT INTO glossaries (id,org_id,source_lang,target_lang,source_term,target_term,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, req.params.org, source_lang,target_lang,source_term,target_term,created_at);
    res.json({ id, created_at });
  });
  r.get('/:org/glossary', (req,res)=>{
    const rows=db.prepare('SELECT * FROM glossaries WHERE org_id=? ORDER BY created_at DESC').all(req.params.org);
    res.json(rows);
  });
  return r;
}
