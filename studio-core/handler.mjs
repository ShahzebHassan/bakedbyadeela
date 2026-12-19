import { createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import defaultHash from './editor-hash.mjs';

const hash = data => createHash('sha256').update(data).digest();
const headers = {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'};
const reply = (body,status=200) => Response.json(body,{status,headers});
const validImage = /^[a-f0-9]{64}$/;
const validPage = /^[a-z][a-z0-9-]{0,75}$/;
const validField = /^(text|photo|price|alt)-[a-z0-9-]{1,90}$/;

function validate(fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields) || JSON.stringify(fields).length > 150000) return false;
  return Object.entries(fields).every(([key,value]) => {
    if (!validField.test(key) || typeof value !== 'string' || !value.trim() || value.length>5000) return false;
    if (key.startsWith('photo-')) return validImage.test(value);
    if (key.startsWith('price-')) return /^(?:0|[1-9]\d{0,4})(?:\.\d{1,2})?$/.test(value) && Number(value)>0;
    return true;
  });
}

export default async function handler(req,store,configuredHash) {
  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action');
    const page = url.searchParams.get('page');
    if (req.method==='GET' && action==='image') {
      const id=url.searchParams.get('id');
      if (!id || !validImage.test(id)) return reply({},404);
      const bytes=await store.get('images/'+id,{type:'arrayBuffer'});
      if (!bytes) return reply({},404);
      return new Response(bytes,{headers:{...headers,'Content-Type':'image/jpeg','Cache-Control':'public,max-age=31536000,immutable','Content-Security-Policy':"default-src 'none'; sandbox"}});
    }
    if (req.method!=='GET') {
      if (req.method!=='POST') return reply({},405);
      const expected=configuredHash || defaultHash;
      const token=req.headers.get('Authorization')?.match(/^Bearer ([\w-]{32,128})$/)?.[1];
      if (!token || !timingSafeEqual(hash(token),Buffer.from(expected,'hex'))) return reply({error:'Check your editor password.'},401);
      if (action==='login') return reply({ok:true});
      if (action==='upload') {
        const buf=Buffer.from(await req.arrayBuffer());
        if(buf.length>3000000 || buf.length<100 || req.headers.get('Content-Type')!=='image/jpeg' ||
          buf.readUIntBE(0,3)!==0xffd8ff || buf.readUInt16BE(buf.length-2)!==0xffd9)
          return reply({error:'Choose a smaller photo.'},400);
        const id=hash(buf).toString('hex');
        await store.set('images/'+id,new Uint8Array(buf),{onlyIfNew:true});
        return reply({id});
      }
    }
    if (!page || !validPage.test(page)) return reply({},400);
    const key='pages/'+page;
    const row=await store.getWithMetadata(key,{type:'json'});
    const current=row?.data || {revision:'',fields:{}};
    const view=doc=>({revision:doc.revision,fields:doc.fields,canUndo:!!doc.previous});
    if(req.method==='GET') return reply(view(current));
    if(!['publish','undo'].includes(action)) return reply({},400);
    const input=await req.json();
    const conflict=()=>reply({error:'This page changed in another session. Reload before publishing.'},409);
    if(input.revision!==current.revision) return conflict();
    const fields=action==='undo'?current.previous:input.fields;
    if(!validate(fields)) return reply({error:'Check for empty fields, long text or invalid prices.'},400);
    const next={revision:randomUUID(),fields,previous:current.fields};
    const result=await store.setJSON(key,next,row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
    return result.modified?reply(view(next)):conflict();
  } catch {
    return reply({error:'Content storage is unavailable. Please try again.'},503);
  }
}
