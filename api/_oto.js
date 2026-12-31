'use strict';
// Server-only OTO adapter for the Vercel API. Refresh token never reaches the browser.
// Official docs: https://docs.tryoto.com/api-reference/overview
// Flow: POST /rest/v2/refreshToken -> access token (1h, Bearer),
// GET /rest/v2/accountInfo (test), POST /rest/v2/createOrder,
// POST /rest/v2/getDeliveryFee (options), POST /rest/v2/createShipment,
// GET /rest/v2/print/{orderId} (printAWBURL + trackingNumber),
// POST /rest/v2/orderStatus (tracking link when present).
const endpoints={production:'https://api.tryoto.com',sandbox:'https://staging-api.tryoto.com'};

function required(value,name,max=300){
  const v=String(value??'').trim();
  if(!v||v.length>max){const e=new Error('Missing or invalid '+name);e.definite=true;throw e;}
  return v;
}
function num(value,name,min=0){
  const n=Number(value);
  if(!Number.isFinite(n)||n<min){const e=new Error('Invalid '+name);e.definite=true;throw e;}
  return n;
}
function baseUrl(config){
  let base=String(config.endpoint||'').trim().replace(/\/+$/,'');
  if(!base)base=endpoints.production;
  if(!/^https:\/\/(api\.tryoto\.com|staging-api\.tryoto\.com)$/i.test(base)){
    const e=new Error('Invalid OTO endpoint; use https://api.tryoto.com');e.definite=true;throw e;
  }
  return base;
}
function otoError(status,body){
  const code=body&&(body.otoErrorCode||body.errorCode||body.code);
  const msg=body&&(body.otoErrorMessage||body.message||body.error);
  const e=new Error('OTO HTTP '+status+(code?' ('+String(code).slice(0,40)+')':'')+(msg?': '+String(msg).slice(0,250):''));
  e.otoCode=code?String(code):'';
  // 4xx (incl. 429) means OTO rejected without creating; 5xx/network is unknown.
  e.definite=status>=400&&status<500;
  return e;
}
function client(config,fetcher){
  const doFetch=fetcher||fetch;
  const base=baseUrl(config);
  const refreshToken=required(config.refreshToken,'OTO refresh token',4096);
  let accessToken='';
  async function raw(method,path,body,auth){
    let response;
    try{
      response=await doFetch(base+path,{method,
        headers:{'content-type':'application/json',accept:'application/json',...(auth?{Authorization:'Bearer '+accessToken}:{})},
        body:body===undefined?undefined:JSON.stringify(body),
        signal:AbortSignal.timeout(30000)});
    }catch(err){err.definite=false;throw err;}
    let data=null;
    try{data=await response.json();}catch(_){data=null;}
    if(!response.ok)throw otoError(response.status,data);
    if(data&&data.success===false)throw otoError(400,data);
    return data||{};
  }
  async function token(){
    if(accessToken)return accessToken;
    const data=await raw('POST','/rest/v2/refreshToken',{refresh_token:refreshToken},false);
    accessToken=required(data.access_token||data.accessToken||data.token,'OTO access token',5000);
    return accessToken;
  }
  async function call(method,path,body){
    await token();
    return raw(method,path,body,true);
  }
  return {call,base,doFetch};
}
// Connection test: refresh token -> access token -> accountInfo. Never creates a shipment.
async function testConnection(config,fetcher){
  const {call}=client(config,fetcher);
  const account=await call('GET','/rest/v2/accountInfo');
  return {ok:true,accountName:account.name||'',packageName:account.packageName||'',
    remainingCredit:account.remainingCredit};
}
function buildOrder(order,config){
  if(!Array.isArray(order.items)||!order.items.length){const e=new Error('At least one product is required');e.definite=true;throw e;}
  const cod=order.payment==='cod';
  const amount=num(order.amount,'order amount');
  const items=order.items.map((i,idx)=>({
    name:required(i.name,'product name'),
    price:num(i.unitPrice,'unit price'),
    quantity:Math.max(1,Math.round(num(i.quantity,'quantity',1))),
    rowTotal:Math.round(num(i.unitPrice,'unit price')*100)*Math.max(1,Math.round(Number(i.quantity)||1))/100,
    sku:'DM-ITEM-'+(idx+1)
  }));
  const customer={name:required(order.customer,'customer name'),
    mobile:required(order.phone,'customer mobile',32),
    address:required(order.address,'customer address',500),
    city:required(order.city,'customer city',100),
    country:required(config.countryCode||'SA','country code',8)};
  if(order.district)customer.district=String(order.district);
  if(order.postcode)customer.postcode=String(order.postcode);
  if(order.shortAddressCode)customer.shortAddressCode=String(order.shortAddressCode);
  if(order.email)customer.email=String(order.email);
  const d=new Date();
  const pad=n=>String(n).padStart(2,'0');
  return {orderId:required(order.orderId,'order id',64),
    pickupLocationCode:required(config.pickupLocationCode,'OTO pickup location code',100),
    createShipment:false,
    payment_method:cod?'cod':'paid',
    amount,amount_due:cod?amount:0,
    subtotal:items.reduce((s,i)=>s+Math.round(i.rowTotal*100),0)/100,
    currency:required(config.currency||'SAR','currency',8),
    packageCount:Math.max(1,Math.round(Number(order.packageCount)||1)),
    packageWeight:num(order.weight,'parcel weight',0.001),
    orderDate:pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear()+' '+pad(d.getHours())+':'+pad(d.getMinutes()),
    customer,items};
}
function pickOption(fee){
  const list=Array.isArray(fee?.deliveryCompany)?fee.deliveryCompany
    :(Array.isArray(fee?.deliveryCompanies)?fee.deliveryCompanies:[]);
  const usable=list.filter(o=>o&&(o.deliveryOptionId!=null));
  if(!usable.length){const e=new Error('OTO returned no delivery options for this order; check carrier contracts/coverage in OTO');e.definite=true;throw e;}
  usable.sort((a,b)=>(Number(a.price)||Infinity)-(Number(b.price)||Infinity));
  return usable[0];
}
async function fetchLabelPdf(url,doFetch){
  // Official label is a URL (printAWBURL); store the PDF bytes as delivered when possible.
  try{
    const r=await doFetch(url,{signal:AbortSignal.timeout(30000)});
    if(!r.ok)return null;
    const buf=Buffer.from(await r.arrayBuffer());
    if(buf.length>12000000||!buf.subarray(0,5).equals(Buffer.from('%PDF-')))return null;
    return buf.toString('base64');
  }catch(_){return null;}
}
async function createShipment(config,order,fetcher){
  const payload=buildOrder(order,config);
  const {call,doFetch}=client(config,fetcher);
  try{
    await call('POST','/rest/v2/createOrder',payload);
  }catch(e){
    // OTO1063 = order id already exists (previous attempt): continue, do not duplicate.
    if(e.otoCode!=='OTO1063')throw e;
  }
  let deliveryOptionId=config.deliveryOptionId?Number(config.deliveryOptionId):null;
  let deliveryCompany='';
  if(!deliveryOptionId||!Number.isFinite(deliveryOptionId)){
    const fee=await call('POST','/rest/v2/getDeliveryFee',{orderId:payload.orderId});
    const option=pickOption(fee);
    deliveryOptionId=Number(option.deliveryOptionId);
    deliveryCompany=option.deliveryOptionName||option.deliveryCompanyName||'';
  }
  try{
    await call('POST','/rest/v2/createShipment',{orderId:payload.orderId,deliveryOptionId});
  }catch(e){
    // OTO1011 = shipment already exists: fall through to label retrieval.
    if(e.otoCode!=='OTO1011')throw e;
  }
  const print=await call('GET','/rest/v2/print/'+encodeURIComponent(payload.orderId));
  const labelUrl=print.printAWBURL||print.printAwbUrl||print.awbUrl||'';
  let trackingNumber=print.trackingNumber||print.tracking_number||'';
  let trackingUrl='';
  try{
    const status=await call('POST','/rest/v2/orderStatus',{orderId:payload.orderId});
    trackingNumber=trackingNumber||status.trackingNumber||'';
    trackingUrl=status.trackingURL||status.trackingUrl||status.trackingLink||status.shipmentTrackingUrl||'';
    deliveryCompany=deliveryCompany||status.deliveryCompany||'';
  }catch(_){/* tracking link is best-effort; label + number already secured */}
  if(!trackingNumber&&!labelUrl){
    const e=new Error('OTO created the shipment but returned no tracking number or label yet; check OTO portal before retrying');
    e.definite=false;throw e;
  }
  const pdfBase64=labelUrl?await fetchLabelPdf(labelUrl,doFetch):null;
  return {trackingNumber:String(trackingNumber||payload.orderId),trackingUrl:String(trackingUrl||''),
    labelUrl:String(labelUrl||''),pdfBase64,deliveryCompany:String(deliveryCompany||'')};
}
module.exports={createShipment,testConnection,buildOrder,pickOption};
