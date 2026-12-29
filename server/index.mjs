import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createImileClient} from './imile.mjs';

// Start: node server/index.mjs (Node 20+). Listen on loopback; place behind HTTPS
// reverse proxy for remote use. Set APP_ORIGIN, APP_ADMIN_PASSWORD (24+ chars),
// SHIPMENT_JOURNAL_DIR (outside the source repo), IMILE_CUSTOMER_ID, IMILE_SIGN_KEY,
// IMILE_PRODUCT_CODE, IMILE_COUNTRY_CODE, IMILE_RETURN_SITUATION_TYPE,
// IMILE_SENDER_JSON (sender address), IMILE_ENVIRONMENT=test|production.
// Set IMILE_ALLOW_PRODUCTION=true only after validating a test shipment.
// Never commit real credentials or customer data.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const staticFiles={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/styles.css':['styles.css','text/css; charset=utf-8'],'/dukhoun-logo.png':['dukhoun-logo.png','image/png']};
const digest=v=>createHash('sha256').update(v).digest();
function same(a,b){return timingSafeEqual(digest(a),digest(b));}
function json(res,status,body){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body));}
async function readJson(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new Error('Invalid content type');
  let size=0, chunks=[];
  for await(const chunk of req){size+=chunk.length;if(size>200000)throw new Error('Request too large');chunks.push(chunk);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function registryFromEnv(env=process.env){
  const registry=new Map();
  const configured=Boolean(env.IMILE_CUSTOMER_ID&&env.IMILE_SIGN_KEY&&env.IMILE_PRODUCT_CODE&&env.IMILE_COUNTRY_CODE&&env.IMILE_RETURN_SITUATION_TYPE&&env.IMILE_SENDER_JSON);
  if(configured){
    registry.set('imile',{name:'iMile',environment:env.IMILE_ENVIRONMENT||'test',adapter:createImileClient({
      customerId:env.IMILE_CUSTOMER_ID,secretKey:env.IMILE_SIGN_KEY,productCode:env.IMILE_PRODUCT_CODE,
      countryCode:env.IMILE_COUNTRY_CODE,returnAddressSituationType:env.IMILE_RETURN_SITUATION_TYPE,
      sender:JSON.parse(env.IMILE_SENDER_JSON),environment:env.IMILE_ENVIRONMENT||'test',allowProduction:env.IMILE_ALLOW_PRODUCTION==='true'
    })});
  }else registry.set('imile',{name:'iMile',environment:'test',adapter:null});
  // Extend this registry for each carrier-specific API adapter.
  for(const [id,name] of [['oto','OTO'],['treek','Treek']])registry.set(id,{name,environment:null,adapter:null});
  return registry;
}
export function createShippingServer({registry,origin,password,journalDir}){
  const parsed=new URL(origin);
  if(parsed.origin!==origin||!(parsed.protocol==='https:'||(['127.0.0.1','localhost'].includes(parsed.hostname)&&parsed.protocol==='http:')))throw new Error('APP_ORIGIN must be exact HTTPS origin or local loopback');
  if(typeof password!=='string'||password.length<24)throw new Error('Set APP_ADMIN_PASSWORD to a strong unique password (24+ characters)');
  if(typeof journalDir!=='string'||!journalDir.trim())throw new Error('Set SHIPMENT_JOURNAL_DIR outside the source repository');
  const journal=resolve(journalDir);
  if(journal===root||journal.startsWith(root+'/')||journal.startsWith(root+'\\'))throw new Error('Journal must be outside the source repository');
  const attempts=new Map();
  const authorized=req=>{
    const auth=req.headers.authorization||'';
    if(!auth.startsWith('Basic '))return false;
    try{return same(Buffer.from(auth.slice(6),'base64').toString('utf8'),'admin:'+password);}catch{return false;}
  };
  const server=createServer(async(req,res)=>{
    res.setHeader('cache-control','no-store');res.setHeader('x-content-type-options','nosniff');
    res.setHeader('referrer-policy','no-referrer');res.setHeader('x-frame-options','DENY');
    const path=new URL(req.url,'http://localhost').pathname;
    if(!authorized(req)){res.setHeader('www-authenticate','Basic realm="Dukhun Tawseel", charset="UTF-8"');return json(res,401,{error:'Authentication required'});}
    if(req.method==='GET'&&staticFiles[path]){
      const [filename,type]=staticFiles[path];
      try{res.writeHead(200,{'content-type':type,'cache-control':'no-store'});res.end(await readFile(join(root,filename)));}catch{res.end();}return;
    }
    if(req.method==='GET'&&path==='/api/carriers'){
      return json(res,200,{carriers:Array.from(registry,([id,v])=>({id,name:v.name,configured:!!v.adapter,environment:v.environment}))});
    }
    const match=path.match(/^\/api\/carriers\/([a-z0-9-]+)\/(test|shipments)$/);
    if(req.method!=='POST'||!match)return json(res,404,{error:'Not found'});
    if(req.headers.origin!==origin)return json(res,403,{error:'Request origin not allowed'});
    const entry=registry.get(match[1]);
    if(!entry?.adapter)return json(res,503,{error:'Carrier is not configured'});
    try{
      const data=await readJson(req);
      if(match[2]==='test'){
        const result=await entry.adapter.testConnection();return json(res,200,result);
      }
      if(data.confirm!==true)return json(res,400,{error:'Confirm shipment details and possible carrier charges first'});
      const key=String(data.orderNo||'').trim();
      if(!/^[A-Za-z0-9_-]{1,64}$/.test(key))return json(res,400,{error:'Invalid order reference'});
      if(entry.environment==='production'&&data.confirmProduction!==true)return json(res,400,{error:'Production shipment needs explicit confirmation'});
      // A persistent reservation prevents accidental duplicates even after restart.
      // No customer name, address, phone or label is retained in the journal.
      await mkdir(journal,{recursive:true,mode:0o700});
      const file=join(journal,match[1]+'-'+digest(key).toString('hex')+'.json');
      const previous=attempts.get(file);
      if(previous&&previous.expires>Date.now())return json(res,200,previous.response);
      try{await writeFile(file,JSON.stringify({state:'started',createdAt:new Date().toISOString()}),{flag:'wx',mode:0o600});}
      catch(e){if(e.code==='EEXIST')return json(res,409,{error:'Request already attempted. Verify the waybill in the carrier portal before retrying.'});throw e;}
      try{
        const result=await entry.adapter.createShipment(data);
        const response={...result,environment:entry.environment};
        await writeFile(file+'.tmp',JSON.stringify({state:'created',trackingNumber:result.trackingNumber}),{mode:0o600});
        await rename(file+'.tmp',file);
        // Label kept only in volatile memory for a short time, not in the journal.
        attempts.set(file,{response,expires:Date.now()+300000});
        const timer=setTimeout(()=>attempts.delete(file),300000);timer.unref();
        return json(res,200,response);
      }catch(e){return json(res,502,{error:'Shipment not confirmed. Check carrier portal for this reference before retrying.'});}
    }catch(e){return json(res,400,{error:'Invalid request or server configuration'});}
  });
  server.requestTimeout=35000;server.headersTimeout=10000;
  return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||8787);
  const server=createShippingServer({registry:registryFromEnv(),origin:process.env.APP_ORIGIN||'http://127.0.0.1:'+port,password:process.env.APP_ADMIN_PASSWORD,journalDir:process.env.SHIPMENT_JOURNAL_DIR||''});
  server.listen(port,'127.0.0.1',()=>console.log('Tawseel server listening on loopback port '+port));
}
