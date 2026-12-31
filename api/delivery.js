'use strict';
// Vercel serverless API. Database access follows the signed-in manager's JWT and RLS.
const actions = new Set(['snapshot','create_order','update_order','save_courier','disable_courier','create_branch','save_branch','delete_branch','save_user','delete_user','create_carrier','save_carrier','save_settings','courier_link','assign_order_courier','issue_imile','imile_label','save_imile_config','test_imile','issue_oto','oto_label','save_oto_config','test_oto']);
const adminActions = new Set(['save_branch','delete_branch','save_user','delete_user','save_imile_config','test_imile','save_oto_config','test_oto']);
const {createShipment:createImileShipment,testConnection:testImileConnection}=require('./_imile.js');
const {createShipment:createOtoShipment,testConnection:testOtoConnection}=require('./_oto.js');
function fail(status, message) { const e = new Error(message); e.status=status; throw e; }
function clean(value,max=200,required=false){
  if(value==null)value='';
  if(typeof value!=='string'||value.length>max||(required&&!value.trim()))fail(400,'راجع البيانات المطلوبة');
  return value.trim();
}
function secret(value){if(value==null)return '';if(typeof value!=='string'||value.length>4096)fail(400,'راجع طول بيانات الربط السرية');return value;}
function normalizeSaudiPhone(p){
  let d=String(p||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g,'');
  if(d.startsWith('00966'))d=d.slice(5);
  else if(d.startsWith('966'))d=d.slice(3);
  else if(d.startsWith('05'))d=d.slice(1);
  return /^5\d{8}$/.test(d)?'0'+d:'';
}
function validate(op,p){
  if(!p||typeof p!=='object'||Array.isArray(p))fail(400,'بيانات غير صالحة');
  if(op==='snapshot')return {};
  if(op==='create_order'||op==='update_order'){
    const out={};
    for(const k of ['id','customer','phone','street','address','mapLink','city','district','branch','carrier','courierId','courierName','courierPhone','notes','payMethod','length','width','height','weight']){
      out[k]=clean(p[k],k==='notes'||k==='mapLink'?1000:200,['id','customer','phone','branch','carrier','payMethod'].includes(k));
    }
    if(!/^\d{1,18}$/.test(out.id))fail(400,'رقم الطلب يجب أن يكون رقماً تسلسلياً');
    out.phone=normalizeSaudiPhone(out.phone);
    if(!out.phone)fail(400,'رقم الجوال غير صالح: أدخله بصيغة 05xxxxxxxx أو 9665xxxxxxxx');
    if(!['دفع إلكتروني','الدفع عند الاستلام'].includes(out.payMethod))fail(400,'طريقة الدفع غير صالحة');
    const amount=Number(p.value), parcels=Number(p.parcels||1), weight=Number(out.weight);
    if(!Number.isFinite(amount)||amount<0||amount>9999999999||!Number.isInteger(parcels)||parcels<1||parcels>100||!Number.isFinite(weight)||weight<=0||weight>1000)fail(400,'راجع القيمة والطرود والوزن');
    if(!Array.isArray(p.items)||!p.items.length||p.items.length>100)fail(400,'أضف الأصناف');
    out.items=p.items.map(i=>{const name=clean(i.name,200,true),quantity=Number(i.quantity),unitPrice=Number(i.unitPrice);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>10000||!Number.isFinite(unitPrice)||unitPrice<0||unitPrice>10000000)fail(400,'راجع الأصناف');return {name,quantity,unitPrice};});
    out.value=amount;out.parcels=parcels;out.pieces=out.items.reduce((n,i)=>n+i.quantity,0);out.itemsSubtotal=out.items.reduce((n,i)=>n+Math.round(i.unitPrice*100)*i.quantity,0)/100;if(op==='create_order')out.status='جديد';
    return out;
  }
  if(op==='assign_order_courier'){
    const orderId=clean(p.order_id,80,true), courierId=clean(p.courier_id,80);
    if(courierId&&!/^CR-[A-Z0-9-]+$/i.test(courierId))fail(400,'رقم المندوب غير صالح');
    if(!courierId)return {order_id:orderId,courier_id:'',courier_name:'',courier_phone:''};
    const phone=normalizeSaudiPhone(clean(p.courier_phone,24,true));
    if(!phone)fail(400,'رقم جوال المندوب غير صالح: أدخله بصيغة 05xxxxxxxx أو 9665xxxxxxxx');
    return {order_id:orderId,courier_id:courierId,courier_name:clean(p.courier_name,200,true),courier_phone:phone};
  }
  if(op==='save_courier'||op==='disable_courier'){
    const id=clean(p.id,80,true);if(!/^CR-[A-Z0-9-]+$/i.test(id))fail(400,'رقم المندوب غير صالح');
    if(op==='disable_courier')return {id};
    const phone=normalizeSaudiPhone(clean(p.phone,24,true));
    if(!phone)fail(400,'رقم جوال المندوب غير صالح: أدخله بصيغة 05xxxxxxxx أو 9665xxxxxxxx');
    return {id,name:clean(p.name,200,true),phone,area:clean(p.area,200)};
  }
  if(op==='create_branch'||op==='save_branch')return {id:clean(p.id,80),name:clean(p.name,200,true),city:clean(p.city,100,true)};
  if(op==='delete_branch')return {id:clean(p.id,80,true)};
  if(op==='save_user'){const role=clean(p.role,40,true);if(!['admin','branch_manager','shipping_staff','warehouse','courier'].includes(role))fail(400,'الصلاحية غير صالحة');return {id:clean(p.id,80),name:clean(p.name,200,true),email:validEmail(clean(p.email,254,true)),role,enabled:p.enabled!==false};}
  if(op==='delete_user')return {id:clean(p.id,80,true)};
  if(op==='create_carrier'||op==='save_carrier'){const code=clean(p.code,32,true),endpoint=clean(p.endpoint,500);if(!/^[a-z][a-z0-9_-]{1,31}$/.test(code)||code==='local')fail(400,'رمز الشركة غير صالح');if(endpoint){let u;try{u=new URL(endpoint);}catch{fail(400,'رابط API غير صالح');}if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)fail(400,'أدخل رابط HTTPS الرسمي دون بيانات سرية أو معلمات');}return {code,name:clean(p.name,150,true),endpoint,client_id:clean(p.client_id,200),login_username:clean(p.login_username,254),login_password:secret(p.login_password),api_key:secret(p.api_key),api_secret:secret(p.api_secret)};}
  if(op==='save_settings'){return {company_name:clean(p.company_name,150,true),support_phone:clean(p.support_phone,30),support_email:clean(p.support_email,254),sender_address:clean(p.sender_address,500)};}
}
function config(){
  const url=process.env.SUPABASE_URL, publishable=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!publishable)fail(503,'الخادم غير مهيأ بعد');
  const parsed=new URL(url);if(parsed.protocol!=='https:')fail(503,'إعداد الخادم غير صالح');
  return {url:parsed.origin,publishable};
}
async function request(cfg,path,key,token,body,method){
  const r=await fetch(cfg.url+path,{method:method||(body===undefined?'GET':'POST'),headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(!r.ok){
    if(path.startsWith('/auth/v1/signup'))fail(400,'تعذر إنشاء الحساب، راجع البيانات أو جرّب إيميلاً آخر');
    if(path.startsWith('/auth/v1/recover'))fail(502,'تعذر إرسال رابط الاسترجاع حالياً، حاول لاحقاً');
    if(path==='/auth/v1/user'&&method==='PUT')fail(401,'رابط الاسترجاع غير صالح أو منتهٍ، اطلب رابطاً جديداً');
    if(path.startsWith('/auth/'))fail(401,'بيانات الدخول غير صحيحة أو انتهت الجلسة');
    if(path.includes('delivery_oto'))fail(r.status===404?502:400,'يلزم تنفيذ ملف SQL الخاص بربط OTO في Supabase أولاً');if(path.includes('delivery_imile')||path.includes('delivery_carrier_shipments'))fail(r.status===404?502:400,'يلزم تنفيذ ملف SQL الخاص بربط iMile في Supabase أولاً');if(path.includes('delivery_order_update')||path.includes('delivery_order_edits'))fail(r.status===404?502:400,'يلزم تنفيذ ملف SQL الخاص بتعديل الطلب في Supabase أولاً');if(path.includes('delivery_order_courier'))fail(r.status===404?502:400,'يلزم تنفيذ ملف SQL الخاص باختيار مندوب الطلب في Supabase أولاً');if(path.includes('delivery_courier'))fail(r.status===404?502:400,'رابط البوليصة غير صالح أو منتهٍ، أو يلزم تنفيذ ملف SQL الخاص ببوليصة المندوب');if(r.status===401||r.status===403)fail(403,'غير مصرح');if(r.status===409)fail(409,'البيانات موجودة مسبقاً');fail(502,'تعذر تنفيذ العملية في قاعدة البيانات');
  }
  const text=await r.text();return text?JSON.parse(text):{};
}
function validEmail(email){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'أدخل بريداً إلكترونياً صحيحاً');return email;}
function validPassword(password){if(typeof password!=='string'||password.length<8||password.length>1024)fail(400,'كلمة المرور 8 أحرف على الأقل');return password;}
const REFRESH_MAX_AGE=30*24*60*60;
function getCookie(req,name){const prefix=name+'=';const raw=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(prefix))?.slice(prefix.length)||'';try{return decodeURIComponent(raw);}catch{return '';}}
function sessionCookies(auth){
  const age=Math.min(Math.max(Number(auth.expires_in)||3600,60),3600);
  return [
    'dm_session='+encodeURIComponent(auth.access_token)+'; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age='+age,
    'dm_refresh='+encodeURIComponent(auth.refresh_token)+'; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age='+REFRESH_MAX_AGE
  ];
}
function clearSessionCookies(res){
  res.setHeader('Set-Cookie',[
    'dm_session=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0',
    'dm_refresh=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0'
  ]);
}
async function refreshSession(cfg,req,res){
  const refreshToken=getCookie(req,'dm_refresh');
  if(!refreshToken)return null;
  try{
    const auth=await request(cfg,'/auth/v1/token?grant_type=refresh_token',cfg.publishable,null,{refresh_token:refreshToken});
    if(!auth.access_token||!auth.refresh_token||!auth.user?.id)throw new Error('invalid refresh response');
    res.setHeader('Set-Cookie',sessionCookies(auth));
    return {token:auth.access_token,user:auth.user};
  }catch(e){
    clearSessionCookies(res);
    return null;
  }
}
async function rpc(cfg, token, userId, op, payload){return request(cfg,'/rest/v1/rpc/delivery_backend',cfg.publishable,token,{actor:userId,op,payload});}
async function rpcAdmin(cfg, token, userId, op, payload){return request(cfg,'/rest/v1/rpc/delivery_admin',cfg.publishable,token,{actor:userId,op,payload});}
async function getAccess(cfg, token, userId){
  try{return await request(cfg,'/rest/v1/rpc/delivery_access',cfg.publishable,token,{actor:userId});}
  catch(e){if(e.status===403)throw e;return {role:'admin',enabled:true,legacy:true};}
}
const roleActions={
  admin:null,
  branch_manager:new Set(['snapshot','create_order','update_order','save_courier','disable_courier','courier_link','assign_order_courier','issue_imile','imile_label','issue_oto','oto_label']),
  shipping_staff:new Set(['snapshot','create_order','update_order','courier_link','assign_order_courier','issue_imile','imile_label','issue_oto','oto_label']),
  warehouse:new Set(['snapshot']),
  courier:new Set(['snapshot'])
};
async function snapshotWithUsers(cfg, token, userId){
  const access=await getAccess(cfg,token,userId);
  const snapshot=await rpc(cfg,token,userId,'snapshot',{});
  try{
    /* تعديلات الطلب تُدمج على نفس الرقم، مع حفظ الحالة الأصلية؛
       حالة المندوب واختياره يُطبقان بعدها فيغطيان عليها. */
    const ed=await request(cfg,'/rest/v1/rpc/delivery_order_edits',cfg.publishable,token,{actor:userId});
    const byOrder=new Map((ed.edits||[]).map(x=>[String(x.order_id),x.order_data||{}]));
    snapshot.orders=(snapshot.orders||[]).map(order=>{
      const data=byOrder.get(String(order.id));
      return data?{...order,...data,id:order.id,status:order.status}:order;
    });
  }catch(e){/* تعديل الطلب غير مفعّل في قاعدة البيانات بعد */}
  try{
    const latest=await request(cfg,'/rest/v1/rpc/delivery_courier_statuses',cfg.publishable,token,{actor:userId});
    const byId=new Map((latest.statuses||[]).map(x=>[x.id,x]));
    for(const order of snapshot.orders||[]){const st=byId.get(order.id);if(st){order.status=st.status;order.status_at=st.status_at;}}
  }catch(e){/* رابط البوليصة غير مفعّل في قاعدة البيانات بعد */}
  try{
    const oc=await request(cfg,'/rest/v1/rpc/delivery_order_couriers',cfg.publishable,token,{actor:userId});
    const byOrder=new Map((oc.assignments||[]).map(x=>[String(x.order_id),x]));
    for(const order of snapshot.orders||[]){
      const a=byOrder.get(String(order.id));
      if(a){order.courierId=a.courier_id||'';order.courierName=a.courier_name||'';order.courierPhone=a.courier_phone||'';}
    }
  }catch(e){/* اختيار مندوب الطلب غير مفعّل في قاعدة البيانات بعد */}
  try{
    const sh=await request(cfg,'/rest/v1/rpc/delivery_carrier_shipments',cfg.publishable,token,{actor:userId});
    snapshot.shipments=sh.shipments||[];
  }catch(e){snapshot.shipments=[];}
  try{
    const ic=await request(cfg,'/rest/v1/rpc/delivery_imile_config',cfg.publishable,token,{actor:userId});
    snapshot.imile_config=ic.config||{};
  }catch(e){snapshot.imile_config={};snapshot.imile_unavailable=true;}
  try{
    const oc=await request(cfg,'/rest/v1/rpc/delivery_oto_config',cfg.publishable,token,{actor:userId});
    snapshot.oto_config=oc.config||{};
  }catch(e){snapshot.oto_config={};snapshot.oto_unavailable=true;}
  snapshot.profile=access;
  if(access.role==='admin'){
    try{const admin=await rpcAdmin(cfg,token,userId,'list_users',{});snapshot.users=admin.users||[];}
    catch(e){snapshot.users=[];snapshot.users_unavailable=true;}
  }else snapshot.users=[];
  return snapshot;
}

// ===== iMile: إصدار بوليصة رسمية من الخادم فقط =====
function imileSetup(setup,order={}){
  const carrier=(setup&&setup.carrier)||{}, cfg=(setup&&setup.config)||{};
  const pick=(...keys)=>{for(const k of keys){const v=carrier[k]??cfg[k];if(typeof v==='string'&&v.trim())return v.trim();}return '';};
  const config={
    endpoint:pick('endpoint'),
    customerId:pick('client_id','customer_id','customerId'),
    secretKey:pick('api_secret','api_key','login_password','secret_key','sign_key'),
    productCode:pick('product_code','logistics_product_code'),
    countryCode:pick('country_code')||'SA',
    returnAddressSituationType:pick('return_situation_type','return_address_situation_type'),
    goodsType:pick('goods_type')||'Normal',
    pickupRequested:cfg.pickup_requested===true||cfg.pickup_requested==='true',
    sender:{contacts:pick('sender_name'),phone:pick('sender_phone'),city:pick('sender_city'),
      zipCode:pick('sender_postal'),address:pick('sender_address'),area:pick('sender_area')}
  };
  const receiverPostal=String(order.postalCode||order.zipCode||(/^\d{5}$/.test(String(order.address||'').trim())?String(order.address).trim():'')||cfg.receiver_postal_default||'').trim();
  const missing=[],missingConnection=[];
  if(config.endpoint&&!/^https:\/\/(openapi\.imile\.com|uat-openapi\.52imile\.cn)(\/|$)/i.test(config.endpoint))missingConnection.push('رابط API الرسمي لـ iMile هو https://openapi.imile.com في إعدادات ربط الشركة، أو اتركه فارغاً للرابط الرسمي');
  if(!config.customerId)missingConnection.push('رقم حساب iMile (Client ID) في إعدادات ربط الشركة');
  if(!config.secretKey)missingConnection.push('مفتاح التوقيع API Secret في إعدادات ربط الشركة');
  missing.push(...missingConnection);
  if(!config.productCode)missing.push('كود منتج الشحن من iMile في إعدادات iMile');
  if(!config.returnAddressSituationType)missing.push('كود سيناريو عنوان الإرجاع من iMile في إعدادات iMile');
  if(!config.sender.contacts)missing.push('اسم المرسل في إعدادات iMile');
  if(!config.sender.phone)missing.push('جوال المرسل في إعدادات iMile');
  if(!config.sender.city)missing.push('مدينة المرسل في إعدادات iMile');
  if(!config.sender.zipCode)missing.push('الرمز البريدي للمرسل في إعدادات iMile');
  if(!config.sender.address)missing.push('عنوان المرسل في إعدادات iMile');
  if(!String(order.city||'').trim())missing.push('مدينة العميل في الطلب');
  if(!String(order.street||order.address||'').trim())missing.push('عنوان العميل التفصيلي في الطلب');
  if(!receiverPostal)missing.push('الرمز البريدي للعميل (أو رمز افتراضي في إعدادات iMile)');
  return {config,receiverPostal,missing,missingConnection};
}
function imileOrder(order,receiverPostal){
  const dim=(v,d)=>{const n=Math.round(Number(v));return Number.isFinite(n)&&n>0?n:d;};
  const items=(Array.isArray(order.items)&&order.items.length?order.items:[{name:'طلب',quantity:1,unitPrice:Number(order.value)||0}]).map(i=>({
    name:String(i.name||''),
    englishName:/^[\x20-\x7E]+$/.test(String(i.name||''))?String(i.name):'Goods',
    quantity:Math.max(1,Math.round(Number(i.quantity)||1)),
    unitPrice:Number(i.unitPrice)||0}));
  const cod=order.payMethod==='الدفع عند الاستلام';
  return {orderNo:String(order.id),payment:cod?'cod':'prepaid',
    codAmount:cod?Number(order.value)||0:0,declaredValue:Number(order.value)||0,
    length:dim(order.length,20),width:dim(order.width,20),height:dim(order.height,15),
    weight:Number(order.weight)>0?Number(order.weight):1,
    packageCount:Math.max(1,Math.round(Number(order.parcels)||1)),items,
    receiver:{contacts:String(order.customer||''),phone:String(order.phone||''),
      city:String(order.city||''),area:String(order.district||''),zipCode:receiverPostal,
      address:String(order.street||order.address||''),
      shortAddress:/^[A-Za-z]{4}\d{4}$/.test(String(order.address||'').trim())?String(order.address).trim():''}};
}
async function issueImile(cfg,token,userId,order){
  if(!order||typeof order!=='object'||Array.isArray(order)||typeof order.id!=='string'||!order.id)fail(400,'بيانات الطلب ناقصة');
  const setup=await request(cfg,'/rest/v1/rpc/delivery_imile_setup',cfg.publishable,token,{actor:userId});
  const {config,receiverPostal,missing}=imileSetup(setup,order);
  if(missing.length)fail(400,'ربط iMile غير مكتمل، ينقص: '+missing.join('، '));
  const reserve=await request(cfg,'/rest/v1/rpc/delivery_imile_reserve',cfg.publishable,token,{actor:userId,p_order_id:order.id,p_order_data:order});
  if(reserve.state==='created')return {ok:true,already:true,tracking_number:reserve.tracking_number,tracking_url:reserve.tracking_url,message:'بوليصة iMile صادرة مسبقاً لهذا الطلب'};
  if(reserve.state!=='reserved'||!reserve.fresh)fail(409,'إصدار سابق لهذا الطلب غير مؤكد النتيجة؛ تحقق من بوابة iMile برقم الطلب قبل أي إعادة إصدار');
  let result;
  try{result=await createImileShipment(config,imileOrder(order,receiverPostal));}
  catch(e){
    const state=e.definite?'rejected':'unknown';
    try{await request(cfg,'/rest/v1/rpc/delivery_imile_mark',cfg.publishable,token,{actor:userId,p_order_id:order.id,p_state:state,p_error:String(e.message||e).slice(0,400)});}catch(_){}
    if(e.definite)fail(400,'رفضت iMile الإصدار: '+String(e.message||e).slice(0,300));
    fail(502,'نتيجة الإصدار غير مؤكدة؛ تحقق من بوابة iMile برقم الطلب قبل إعادة المحاولة');
  }
  const trackingUrl='https://www.imile.com/SA-en/track?waybillNo='+encodeURIComponent(result.trackingNumber);
  await request(cfg,'/rest/v1/rpc/delivery_imile_complete',cfg.publishable,token,{actor:userId,p_order_id:order.id,p_tracking:result.trackingNumber,p_url:trackingUrl,p_pdf:result.pdfBase64});
  return {ok:true,tracking_number:result.trackingNumber,tracking_url:trackingUrl,message:'صدرت بوليصة iMile وحُفظت'};
}
async function testImile(cfg,token,userId){
  const setup=await request(cfg,'/rest/v1/rpc/delivery_imile_setup',cfg.publishable,token,{actor:userId});
  const {config,missing,missingConnection}=imileSetup(setup);
  // إعدادات الإصدار الناقصة وحدها لا تمنع اختبار التوكن؛ بنود الطلب لا تدخل هنا.
  const missingConfig=missing.filter(m=>!missingConnection.includes(m)&&!m.includes('في الطلب')&&!m.includes('الرمز البريدي للعميل'));
  const testedAt=new Date().toISOString();
  let status,message;
  if(missingConnection.length){
    status='incomplete';
    message='ينقص لاختبار الربط: '+missingConnection.join('، ');
  }else{
    try{
      await testImileConnection(config);
      if(missingConfig.length){status='partial';message='نجح اختبار ربط iMile (تم الحصول على توكن)، وينقص لإصدار البوالص: '+missingConfig.join('، ');}
      else{status='connected';message='نجح اختبار ربط iMile؛ البيانات صحيحة وجاهز للإصدار';}
    }catch(e){
      status='failed';
      message='فشل اختبار ربط iMile: '+String(e.message||e).slice(0,300);
    }
  }
  // حفظ نتيجة الاختبار في الإعدادات الإضافية لتحديث حالة البطاقة بعد التحديث أيضاً.
  const merged={...((setup&&setup.config)||{}),_test_status:status,_test_at:testedAt,_test_message:message};
  try{await request(cfg,'/rest/v1/rpc/delivery_imile_config_save',cfg.publishable,token,{actor:userId,p_config:merged});}catch(e){/* النتيجة تصل للواجهة حتى لو تعذر حفظها */}
  return {ok:status==='connected'||status==='partial',status,message,missing:missingConnection.concat(missingConfig),tested_at:testedAt};
}

// ===== OTO: إصدار بوليصة رسمية من الخادم فقط =====
function otoSetup(setup,order={}){
  const carrier=(setup&&setup.carrier)||{}, cfg=(setup&&setup.config)||{};
  const pick=(...keys)=>{for(const k of keys){const v=carrier[k]??cfg[k];if(typeof v==='string'&&v.trim())return v.trim();}return '';};
  const config={
    endpoint:pick('endpoint'),
    refreshToken:pick('api_key','api_secret','login_password','refresh_token'),
    pickupLocationCode:pick('pickup_location_code','pickupLocationCode'),
    deliveryOptionId:pick('delivery_option_id','deliveryOptionId'),
    countryCode:pick('country_code')||'SA',
    currency:pick('currency')||'SAR'
  };
  const missing=[],missingConnection=[];
  if(config.endpoint&&!/^https:\/\/(api\.tryoto\.com|staging-api\.tryoto\.com)(\/|$)/i.test(config.endpoint))missingConnection.push('رابط API الرسمي لـ OTO هو https://api.tryoto.com في إعدادات ربط الشركة، أو اتركه فارغاً للرابط الرسمي');
  if(!config.refreshToken)missingConnection.push('Refresh Token من OTO (Settings ثم API Integrations ثم Connect) في خانة API Key بإعدادات ربط الشركة');
  missing.push(...missingConnection);
  if(!config.pickupLocationCode)missing.push('كود موقع الاستلام Pickup Location Code من حساب OTO في إعدادات OTO');
  if(order.id){
    if(!String(order.customer||'').trim())missing.push('اسم العميل في الطلب');
    if(!String(order.phone||'').trim())missing.push('جوال العميل في الطلب');
    if(!String(order.city||'').trim())missing.push('مدينة العميل في الطلب');
    if(!String(order.street||order.address||'').trim())missing.push('عنوان العميل التفصيلي في الطلب');
  }
  return {config,missing,missingConnection};
}
function otoOrder(order){
  const items=(Array.isArray(order.items)&&order.items.length?order.items:[{name:'طلب',quantity:1,unitPrice:Number(order.value)||0}]).map(i=>({
    name:String(i.name||'طلب'),
    quantity:Math.max(1,Math.round(Number(i.quantity)||1)),
    unitPrice:Number(i.unitPrice)||0}));
  const cod=order.payMethod==='الدفع عند الاستلام';
  const addressText=String(order.address||'').trim();
  return {orderId:String(order.id),payment:cod?'cod':'prepaid',
    amount:Number(order.value)||0,
    weight:Number(order.weight)>0?Number(order.weight):1,
    packageCount:Math.max(1,Math.round(Number(order.parcels)||1)),items,
    customer:String(order.customer||''),phone:String(order.phone||''),
    city:String(order.city||''),district:String(order.district||''),
    address:String(order.street||addressText||''),
    postcode:/^\d{5}$/.test(addressText)?addressText:'',
    shortAddressCode:/^[A-Za-z]{4}\d{4}$/.test(addressText)?addressText:''};
}
async function issueOto(cfg,token,userId,order){
  if(!order||typeof order!=='object'||Array.isArray(order)||typeof order.id!=='string'||!order.id)fail(400,'بيانات الطلب ناقصة');
  const setup=await request(cfg,'/rest/v1/rpc/delivery_oto_setup',cfg.publishable,token,{actor:userId});
  const {config,missing}=otoSetup(setup,order);
  if(missing.length)fail(400,'ربط OTO غير مكتمل، ينقص: '+missing.join('، '));
  const reserve=await request(cfg,'/rest/v1/rpc/delivery_oto_reserve',cfg.publishable,token,{actor:userId,p_order_id:order.id,p_order_data:order});
  if(reserve.state==='created')return {ok:true,already:true,tracking_number:reserve.tracking_number,tracking_url:reserve.tracking_url,label_url:reserve.label_url,message:'بوليصة OTO صادرة مسبقاً لهذا الطلب'};
  if(reserve.state!=='reserved'||!reserve.fresh)fail(409,'إصدار سابق لهذا الطلب غير مؤكد النتيجة؛ تحقق من بوابة OTO برقم الطلب قبل أي إعادة إصدار');
  let result;
  try{result=await createOtoShipment(config,otoOrder(order));}
  catch(e){
    const state=e.definite?'rejected':'unknown';
    try{await request(cfg,'/rest/v1/rpc/delivery_oto_mark',cfg.publishable,token,{actor:userId,p_order_id:order.id,p_state:state,p_error:String(e.message||e).slice(0,400)});}catch(_){}
    if(e.definite)fail(400,'رفضت OTO الإصدار: '+String(e.message||e).slice(0,300));
    fail(502,'نتيجة الإصدار غير مؤكدة؛ تحقق من بوابة OTO برقم الطلب قبل إعادة المحاولة');
  }
  await request(cfg,'/rest/v1/rpc/delivery_oto_complete',cfg.publishable,token,{actor:userId,p_order_id:order.id,p_tracking:result.trackingNumber,p_url:result.trackingUrl||'',p_pdf:result.pdfBase64||null,p_label_url:result.labelUrl||''});
  return {ok:true,tracking_number:result.trackingNumber,tracking_url:result.trackingUrl,label_url:result.labelUrl,delivery_company:result.deliveryCompany,message:'صدرت بوليصة OTO وحُفظت'+(result.deliveryCompany?' عبر '+result.deliveryCompany:'')};
}
async function testOto(cfg,token,userId){
  const setup=await request(cfg,'/rest/v1/rpc/delivery_oto_setup',cfg.publishable,token,{actor:userId});
  const {config,missing,missingConnection}=otoSetup(setup);
  const missingConfig=missing.filter(m=>!missingConnection.includes(m));
  const testedAt=new Date().toISOString();
  let status,message;
  if(missingConnection.length){
    status='incomplete';
    message='ينقص لاختبار الربط: '+missingConnection.join('، ');
  }else{
    try{
      const account=await testOtoConnection(config);
      const who=account.accountName?' لحساب '+account.accountName:'';
      if(missingConfig.length){status='partial';message='نجح اختبار ربط OTO'+who+'، وينقص لإصدار البوالص: '+missingConfig.join('، ');}
      else{status='connected';message='نجح اختبار ربط OTO'+who+'؛ البيانات صحيحة وجاهز للإصدار';}
    }catch(e){
      status='failed';
      message='فشل اختبار ربط OTO: '+String(e.message||e).slice(0,300);
    }
  }
  const merged={...((setup&&setup.config)||{}),_test_status:status,_test_at:testedAt,_test_message:message};
  try{await request(cfg,'/rest/v1/rpc/delivery_oto_config_save',cfg.publishable,token,{actor:userId,p_config:merged});}catch(e){/* النتيجة تصل للواجهة حتى لو تعذر حفظها */}
  return {ok:status==='connected'||status==='partial',status,message,missing:missingConnection.concat(missingConfig),tested_at:testedAt};
}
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
    const cfg=config();
    if(action==='logout'){
      const token=getCookie(req,'dm_session');
      if(token){try{await request(cfg,'/auth/v1/logout',cfg.publishable,token,{});}catch(e){/* نمسح الكوكيز محلياً حتى لو انتهت الجلسة أصلاً */}}
      clearSessionCookies(res);
      return res.status(200).json({ok:true});
    }
    if(action==='login'){
      const email=clean(payload.email,254,true),password=payload.password;
      if(typeof password!=='string'||!password.length||password.length>1024)fail(400,'كلمة المرور غير صالحة');
      const auth=await request(cfg,'/auth/v1/token?grant_type=password',cfg.publishable,null,{email,password});
      if(!auth.access_token||!auth.refresh_token||!auth.user?.id)fail(502,'تعذر بدء الجلسة');
      const snapshot=await snapshotWithUsers(cfg,auth.access_token,auth.user.id);
      res.setHeader('Set-Cookie',sessionCookies(auth));
      return res.status(200).json(snapshot);
    }
    if(action==='signup'){
      const name=clean(payload.name,200,true),email=validEmail(clean(payload.email,254,true)),password=validPassword(payload.password);
      await request(cfg,'/auth/v1/signup?redirect_to='+encodeURIComponent(origin+'/'),cfg.publishable,null,{email,password,data:{full_name:name}});
      return res.status(200).json({ok:true,message:'تم إنشاء الحساب، وبانتظار تفعيل المدير قبل الدخول'});
    }
    if(action==='reset_password'){
      const email=validEmail(clean(payload.email,254,true));
      await request(cfg,'/auth/v1/recover?redirect_to='+encodeURIComponent(origin+'/'),cfg.publishable,null,{email});
      return res.status(200).json({ok:true,message:'إذا كان هذا الإيميل مسجلاً، سيصلك رابط استرجاع كلمة المرور'});
    }
    if(action==='update_password'){
      const token=payload.access_token,password=validPassword(payload.password);
      if(typeof token!=='string'||token.length<20||token.length>4096)fail(401,'رابط الاسترجاع غير صالح أو منتهٍ، اطلب رابطاً جديداً');
      await request(cfg,'/auth/v1/user',cfg.publishable,token,{password},'PUT');
      return res.status(200).json({ok:true,message:'تم تغيير كلمة المرور، سجل الدخول الآن'});
    }
    if(action==='courier_waybill'||action==='courier_status'){
      const token=clean(payload.token,64,true);
      if(!/^[a-f0-9]{64}$/.test(token))fail(400,'رابط البوليصة غير صالح');
      if(action==='courier_waybill')return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_courier_waybill',cfg.publishable,null,{p_token:token}));
      const status=clean(payload.status,30,true);
      if(!['تم استلامه','تم تسليمه','تم رفضه'].includes(status))fail(400,'حالة غير صالحة');
      return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_courier_set_status',cfg.publishable,null,{p_token:token,p_status:status}));
    }
    if(!actions.has(action))fail(400,'العملية غير متاحة');
    let token=getCookie(req,'dm_session'),user=null;
    if(token){
      try{user=await request(cfg,'/auth/v1/user',cfg.publishable,token);}
      catch(e){if(e.status!==401)throw e;token='';}
    }
    if(!user){
      const refreshed=await refreshSession(cfg,req,res);
      if(!refreshed)fail(401,'سجل الدخول أولاً');
      token=refreshed.token;user=refreshed.user;
    }
    const access=await getAccess(cfg,token,user.id);
    const allowed=roleActions[access.role];
    if(allowed&&!allowed.has(action))fail(403,'صلاحيتك لا تسمح بهذه العملية');
    if(action==='snapshot')return res.status(200).json(await snapshotWithUsers(cfg,token,user.id));
    if(action==='update_order'){
      const order=validate(action,payload);
      /* لا تعديل بعد إصدار بوليصة شركة شحن (iMile أو غيرها)؛
         بوليصتنا المحلية لا تُسجل هنا فلا تمنع التعديل. */
      try{
        const sh=await request(cfg,'/rest/v1/rpc/delivery_carrier_shipments',cfg.publishable,token,{actor:user.id});
        if((sh.shipments||[]).some(x=>String(x.order_id)===order.id&&x.state==='created'))
          fail(409,'لا يمكن تعديل الطلب بعد إصدار بوليصة شركة الشحن');
      }catch(e){if(e.status===409)throw e;/* جدول شحنات الشركات غير مفعّل بعد: لا بوليصة صادرة من التطبيق */}
      return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_order_update',cfg.publishable,token,{actor:user.id,p_order_id:order.id,p_order_data:order}));
    }
    if(action==='assign_order_courier'){
      const a=validate(action,payload);
      return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_order_courier_assign',cfg.publishable,token,{actor:user.id,p_order_id:a.order_id,p_courier_id:a.courier_id,p_courier_name:a.courier_name,p_courier_phone:a.courier_phone}));
    }
    if(action==='courier_link'){
      const order=payload.order;
      if(!order||typeof order!=='object'||Array.isArray(order)||typeof order.id!=='string'||!order.id)fail(400,'بيانات الطلب ناقصة');
      /* شركة الشحن لا تمنع رابط بوليصة مندوبنا؛ الاختيار المحفوظ على الطلب هو المرجع. */
      try{
        const oc=await request(cfg,'/rest/v1/rpc/delivery_order_couriers',cfg.publishable,token,{actor:user.id});
        const a=(oc.assignments||[]).find(x=>String(x.order_id)===String(order.id));
        if(a){order.courierId=a.courier_id||'';order.courierName=a.courier_name||'';order.courierPhone=a.courier_phone||'';}
      }catch(e){/* يُنشأ الرابط ببيانات الطلب المرسلة إن لم يُفعَّل جدول الاختيار بعد */}
      const result=await request(cfg,'/rest/v1/rpc/delivery_courier_link_create',cfg.publishable,token,{actor:user.id,p_order_id:order.id,p_order_data:order});
      if(!result.token)fail(502,'تعذر إنشاء رابط البوليصة');
      return res.status(200).json({ok:true,url:origin+'/?waybill='+result.token});
    }
    if(action==='issue_imile'){
      if(payload.confirm!==true)fail(400,'أكّد إصدار بوليصة iMile أولاً');
      return res.status(200).json(await issueImile(cfg,token,user.id,payload.order));
    }
    if(action==='imile_label'){
      const orderId=clean(payload.order_id,80,true);
      return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_imile_label',cfg.publishable,token,{actor:user.id,p_order_id:orderId}));
    }
    if(action==='test_imile'){
      return res.status(200).json(await testImile(cfg,token,user.id));
    }
    if(action==='issue_oto'){
      if(payload.confirm!==true)fail(400,'أكّد إصدار بوليصة OTO أولاً');
      return res.status(200).json(await issueOto(cfg,token,user.id,payload.order));
    }
    if(action==='oto_label'){
      const orderId=clean(payload.order_id,80,true);
      return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_oto_label',cfg.publishable,token,{actor:user.id,p_order_id:orderId}));
    }
    if(action==='test_oto'){
      return res.status(200).json(await testOto(cfg,token,user.id));
    }
    if(action==='save_oto_config'){
      const raw=(payload.config&&typeof payload.config==='object'&&!Array.isArray(payload.config))?payload.config:{};
      const config={};
      for(const k of ['pickup_location_code','delivery_option_id','country_code','currency'])config[k]=clean(raw[k],200);
      if(config.delivery_option_id&&!/^\d+$/.test(config.delivery_option_id))fail(400,'رقم خيار التوصيل يجب أن يكون أرقاماً أو فارغاً لاختيار الأرخص');
      return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_oto_config_save',cfg.publishable,token,{actor:user.id,p_config:config}));
    }
    if(action==='save_imile_config'){
      const raw=(payload.config&&typeof payload.config==='object'&&!Array.isArray(payload.config))?payload.config:{};
      const config={};
      for(const k of ['product_code','country_code','return_situation_type','goods_type','sender_name','sender_phone','sender_city','sender_postal','sender_address','sender_area','receiver_postal_default'])config[k]=clean(raw[k],k==='sender_address'?500:200);
      config.pickup_requested=raw.pickup_requested===true;
      return res.status(200).json(await request(cfg,'/rest/v1/rpc/delivery_imile_config_save',cfg.publishable,token,{actor:user.id,p_config:config}));
    }
    const cleanPayload=validate(action,payload);
    const result=adminActions.has(action)?await rpcAdmin(cfg,token,user.id,action,cleanPayload):await rpc(cfg,token,user.id,action,cleanPayload);
    if((action==='save_carrier'||action==='create_carrier')&&['imile','oto'].includes(cleanPayload.code)){
      // تغيير بيانات الربط يلغي نتيجة اختبار سابق.
      try{
        const code=cleanPayload.code;
        const ic=await request(cfg,'/rest/v1/rpc/delivery_'+code+'_config',cfg.publishable,token,{actor:user.id});
        const cfgNow={...(ic.config||{})};delete cfgNow._test_status;delete cfgNow._test_at;delete cfgNow._test_message;
        await request(cfg,'/rest/v1/rpc/delivery_'+code+'_config_save',cfg.publishable,token,{actor:user.id,p_config:cfgNow});
      }catch(e){/* لا يفشل الحفظ بسبب تصفير حالة الاختبار */}
    }
    return res.status(200).json(result);
  } catch(e){return res.status(e.status||500).json({error:e.status?e.message:'تعذر الاتصال بالخادم'});}
};
