import express from 'express';
import Tesseract from 'tesseract.js';
import fetch from 'node-fetch';
const router=express.Router();
async function translate({ text, target='en' }){
  const url=(process.env.LIBRE_URL||'https://libretranslate.com').replace(/\/$/,'');
  const r=await fetch(`${url}/translate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:text,source:'auto',target,format:'text'})});
  const j=await r.json(); return j.translatedText||text;
}
router.post('/', async (req,res)=>{
  try{
    const { imageBase64, target='en' }=req.body||{};
    if(!imageBase64) return res.status(400).json({ error:'Missing imageBase64' });
    const buf=Buffer.from(imageBase64.split(',').pop(),'base64');
    const { data }=await Tesseract.recognize(buf,'eng+spa+por+fra+deu+ita');
    const text=(data.text||'').trim();
    const translated=text?await translate({ text, target }):'';
    res.json({ text, translated });
  }catch(e){ console.error(e); res.status(500).json({ error:e.message }); }
});
export default router;
