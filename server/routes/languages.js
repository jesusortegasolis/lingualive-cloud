import express from 'express';
import fetch from 'node-fetch';
const router=express.Router();
router.get('/', async (_req,res)=>{
  try{ const url=(process.env.LIBRE_URL||'https://libretranslate.com').replace(/\/$/,''); const r=await fetch(`${url}/languages`); const j=await r.json(); res.json(j); }
  catch{ res.json([{code:'en',name:'English'},{code:'es',name:'Spanish'}]); }
});
export default router;
