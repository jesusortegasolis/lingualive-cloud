import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createUser } from '../lib/db.js';

export function authMiddleware(req,res,next){
  const hdr=req.headers.authorization||'';
  const token=hdr.startsWith('Bearer ')?hdr.slice(7):null;
  if(!token) return res.status(401).json({ error:'No token' });
  try{ req.user=jwt.verify(token, process.env.JWT_SECRET||'dev'); next(); }catch{ return res.status(401).json({ error:'Invalid token' }); }
}

export default function authRouter(db){
  const router=express.Router();
  router.post('/register',(req,res)=>{
    const { email, password, display_name }=req.body||{};
    if(!email||!password) return res.status(400).json({ error:'Missing email or password' });
    try { const u=createUser(db,{email,password,display_name}); const token=jwt.sign({id:u.id,email:u.email},process.env.JWT_SECRET||'dev',{expiresIn:'7d'}); res.json({ token, user:u }); }
    catch { res.status(400).json({ error:'User exists?' }); }
  });
  router.post('/login',(req,res)=>{
    const { email, password }=req.body||{};
    const row=db.prepare('SELECT * FROM users WHERE email=?').get(email);
    if(!row) return res.status(401).json({ error:'Invalid credentials' });
    if(!bcrypt.compareSync(password,row.password_hash)) return res.status(401).json({ error:'Invalid credentials' });
    const token=jwt.sign({id:row.id,email:row.email},process.env.JWT_SECRET||'dev',{expiresIn:'7d'});
    res.json({ token, user:{ id:row.id, email:row.email, display_name:row.display_name } });
  });
  // OIDC/OAuth scaffolds (Google, Microsoft) — implement with your provider credentials
  router.get('/oidc/:provider', (_req,res)=> res.status(501).json({ error:'OIDC not configured in demo' }));
  return router;
}
