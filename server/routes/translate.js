import fetch from 'node-fetch';
import express from 'express';
const router = express.Router();

async function applyGlossary(text, { entries=[] }){
  // Very simple apply: replace source_term with target_term
  let out=text;
  for(const g of entries) {
    const re=new RegExp(`\\b${g.source_term}\\b`,'gi');
    out = out.replace(re, g.target_term);
  }
  return out;
}

async function doTranslate({ text, source='auto', target='en' }) {
  const provider=(process.env.TRANSLATOR||'libre').toLowerCase();
  if(provider==='mock') return { translated:`[${target}] `+text, provider };
  if(provider==='libre'){
    const url=(process.env.LIBRE_URL||'https://libretranslate.com').replace(/\/$/,'');
    const r=await fetch(`${url}/translate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:text,source,target,format:'text'})});
    const j=await r.json(); return { translated: j.translatedText||text, provider };
  }
  if(provider==='openai'){
    const key=process.env.OPENAI_API_KEY; if(!key) throw new Error('Missing OPENAI_API_KEY');
    const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({ model:'gpt-4o-mini', messages:[{role:'system',content:'You are a translator. Only return the translation.'},{role:'user',content:`Translate from ${source} to ${target}: ${text}`}] }) });
    const j=await r.json(); return { translated: j.choices?.[0]?.message?.content?.trim()||text, provider };
  }
  throw new Error('Unknown provider');
}

router.post('/', async (req,res)=>{
  try{
    const { text, source='auto', target='en', glossary=[] }=req.body||{};
    if(!text||!target) return res.status(400).json({ error:'Missing text or target' });
    const { translated, provider }=await doTranslate({ text, source, target });
    const post = await applyGlossary(translated, { entries: glossary });
    res.json({ text, translated: post, source, target, provider });
  }catch(e){ console.error(e); res.status(500).json({ error:e.message }); }
});
export default router;
