'use strict';
// Vercel serverless API. Database access follows the signed-in manager's JWT and RLS.
const actions = new Set(['snapshot','create_order','save_courier','disable_courier','create_branch','create_carrier','save_carrier','save_settings']);
function fail(status, message) { const e = new Error(message); e.status=status; throw e; }
function clean(value,max=200,required=false){
  if(value==null)value='';
  if(typeof value!=='string'||value.length>max||(required&&!value.trim()))fail(400,'راجع البيانات المطلوبة');
  return value.trim();
}
function secret(value){if(value==null)return '';if(typeof value!=='string'||value.length>4096)fail(400,'راجع طول بيانات الربط السرية');return value;}
function validate(op,p){
  if(!p||typeof p!=='object'||Array.isArray(p))fail(400,'بيانات غير صالحة');
  if(op==='snapshot')return {};
  if(op==='create_order'){
    const out={};
    for(const k of ['id','customer','phone','street','address','mapLink','city','district','branch','carrier','courierId','courierName','courierPhone','notes','payMethod','length','width','height','weight']){
      out[k]=clean(p[k],k==='notes'||k==='mapLink'?1000:200,['id','customer','phone','branch','carrier','payMethod'].includes(k));
    }
    if(!/^DM-[A-Z0-9-]{1,60}$/.test(out.id)||!/^[+0-9 ()-]{7,24}$/.test(out.phone))fail(400,'رقم الطلب أو الجوال غير صالح');
    if(!['دفع إلكتروني','الدفع عند الاستلام'].includes(out.payMethod))fail(400,'طريقة الدفع غير صالحة');
    const amount=Number(p.value), parcels=Number(p.parcels||1), weight=Number(out.weight);
    if(!Number.isFinite(amount)||amount<0||amount>9999999999||!Number.isInteger(parcels)||parcels<1||parcels>100||!Number.isFinite(weight)||weight<=0||weight>1000)fail(400,'راجع القيمة والطرود والوزن');
    if(!Array.isArray(p.items)||!p.items.length||p.items.length>100)fail(400,'أضف الأصناف');
    out.items=p.items.map(i=>{const name=clean(i.name,200,true),quantity=Number(i.quantity),unitPrice=Number(i.unitPrice);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>10000||!Number.isFinite(unitPrice)||unitPrice<0||unitPrice>10000000)fail(400,'راجع الأصناف');return {name,quantity,unitPrice};});
    out.value=amount;out.parcels=parcels;out.pieces=out.items.reduce((n,i)=>n+i.quantity,0);out.itemsSubtotal=out.items.reduce((n,i)=>n+Math.round(i.unitPrice*100)*i.quantity,0)/100;out.status='جديد';
    return out;
  }
  if(op==='save_courier'||op==='disable_courier'){
    const id=clean(p.id,80,true);if(!/^CR-[A-Z0-9-]+$/i.test(id))fail(400,'رقم المندوب غير صالح');
    return op==='disable_courier'?{id}:{id,name:clean(p.name,200,true),phone:clean(p.phone,24,true),area:clean(p.area,200)};
  }
  if(op==='create_branch')return {name:clean(p.name,200,true),city:clean(p.city,100,true)};
  if(op==='create_carrier'||op==='save_carrier'){const code=clean(p.code,32,true),endpoint=clean(p.endpoint,500);if(!/^[a-z][a-z0-9_-]{1,31}$/.test(code)||code==='local')fail(400,'رمز الشركة غير صالح');if(endpoint){let u;try{u=new URL(endpoint);}catch{fail(400,'رابط API غير صالح');}if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)fail(400,'أدخل رابط HTTPS الرسمي دون بيانات سرية أو معلمات');}return {code,name:clean(p.name,150,true),endpoint,client_id:clean(p.client_id,200),login_username:clean(p.login_username,254),login_password:secret(p.login_password),api_key:secret(p.api_key),api_secret:secret(p.api_secret)};}
  if(op==='save_settings'){return {company_name:clean(p.company_name,150,true),support_phone:clean(p.support_phone,30),support_email:clean(p.support_email,254),sender_address:clean(p.sender_address,500)};}
}
function config(){
  const url=process.env.SUPABASE_URL, publishable=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!publishable)fail(503,'الخادم غير مهيأ بعد');
  const parsed=new URL(url);if(parsed.protocol!=='https:')fail(503,'إعداد الخادم غير صالح');
  return {url:parsed.origin,publishable};
}
async function request(cfg,path,key,token,body){
  const r=await fetch(cfg.url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(!r.ok){if(path.startsWith('/auth/'))fail(401,'بيانات الدخول غير صحيحة أو انتهت الجلسة');if(r.status===401||r.status===403)fail(403,'غير مصرح');if(r.status===409)fail(409,'البيانات موجودة مسبقاً');fail(502,'تعذر تنفيذ العملية في قاعدة البيانات');}
  return r.json();
}
function getCookie(req){return (req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('dm_session='))?.slice(11)||'';}
async function rpc(cfg, token, userId, op, payload){return request(cfg,'/rest/v1/rpc/delivery_backend',cfg.publishable,token,{actor:userId,op,payload});}
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  try {
    if(req.method!=='POST')fail(405,'طريقة الطلب غير متاحة');
    // Reject cross-site writes even when cookies are present.
    const origin=req.headers.origin;
    if(!origin||new URL(origin).host!==req.headers.host||req.headers['sec-fetch-site']==='cross-site')fail(403,'طلب من مصدر غير مسموح');
    if(!(req.headers['content-type']||'').startsWith('application/json'))fail(415,'نوع الطلب غير صالح');
    const data=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!data||JSON.stringify(data).length>150000)fail(400,'طلب غير صالح');
    const {action,payload={}}=data;
    if(action==='logout'){res.setHeader('Set-Cookie','dm_session=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0');return res.status(200).json({ok:true});}
    const cfg=config();
    if(action==='login'){
      const email=clean(payload.email,254,true),password=payload.password;
      if(typeof password!=='string'||!password.length||password.length>1024)fail(400,'كلمة المرور غير صالحة');
      const auth=await request(cfg,'/auth/v1/token?grant_type=password',cfg.publishable,null,{email,password});
      const snapshot=await rpc(cfg,auth.access_token,auth.user.id,'snapshot',{});
      const age=Math.min(Math.max(Number(auth.expires_in)||0,0),3600);
      if(!age||!auth.access_token)fail(502,'تعذر بدء الجلسة');
      res.setHeader('Set-Cookie','dm_session='+auth.access_token+'; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age='+age);
      return res.status(200).json(snapshot);
    }
    if(!actions.has(action))fail(400,'العملية غير متاحة');
    const token=getCookie(req);if(!token)fail(401,'سجل الدخول أولاً');
    const user=await request(cfg,'/auth/v1/user',cfg.publishable,token);
    const result=await rpc(cfg,token,user.id,action,validate(action,payload));
    return res.status(200).json(result);
  } catch(e){return res.status(e.status||500).json({error:e.status?e.message:'تعذر الاتصال بالخادم'});}
};
