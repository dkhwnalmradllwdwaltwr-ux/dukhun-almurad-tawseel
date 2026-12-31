'use strict';
// Server-only iMile adapter for the Vercel API. Credentials never reach the browser.
// Mirrors server/imile.mjs (signed SHA256 requests, Order V2 createOrder).
const {createHash}=require('node:crypto');
const endpoints={test:'https://uat-openapi.52imile.cn',production:'https://openapi.imile.com'};

function signRequest(secret,fields,param){
  const text=Object.keys(fields).sort().map(k=>k+String(fields[k])).join('');
  return createHash('sha256').update(secret+text+JSON.stringify(param)+secret,'utf8').digest('hex').toUpperCase();
}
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
function int(value,name,min=1){const n=num(value,name,min);if(!Number.isSafeInteger(n)){const e=new Error('Invalid '+name);e.definite=true;throw e;}return n;}
function address(input,type,country){
  const result={contacts:required(input.contacts,'contact'),phone:required(input.phone,'phone',32),addressType:type,
    country:required(country,'country code',32),city:required(input.city,'city',64),
    zipCode:required(input.zipCode,'postal code',16),address:required(input.address,'street address',300)};
  for(const key of ['contactCompany','province','area','street'])if(input[key])result[key]=String(input[key]);
  if(type==='customer'&&input.shortAddress)result.shortAddress=String(input.shortAddress);
  return result;
}
function buildOrder(order,config){
  if(!Array.isArray(order.items)||!order.items.length){const e=new Error('At least one product is required');e.definite=true;throw e;}
  const skuInfos=order.items.map(i=>{
    const out={skuName:required(i.englishName,'English product name'),skuQty:int(i.quantity,'quantity'),
      skuDeclaredValue:num(i.unitPrice,'unit price'),skuProductValue:num(i.unitPrice,'unit price')};
    if(i.name)out.skuLocalName=String(i.name);
    return out;
  });
  const length=int(order.length,'length'),width=int(order.width,'width'),high=int(order.height,'height');
  const goodsType=required(config.goodsType||'Normal','cargo category',32);
  if(!['Normal','Sensitive','Battery','PureBattery','File','Parcel'].includes(goodsType)){const e=new Error('Invalid cargo category');e.definite=true;throw e;}
  const productValue=skuInfos.reduce((s,i)=>s+Math.round(i.skuProductValue*100)*i.skuQty,0)/100;
  const sender=address(config.sender,'warehouse',config.countryCode);
  return {orderNo:required(order.orderNo,'order number',64),orderType:'100',
    serviceInfo:{logisticsProductCode:required(config.productCode,'logistics product code',32),deliveryService:'Delivery',pickupService:config.pickupRequested===true?1:0},
    packageInfo:{paymentMethod:order.payment==='cod'?'Cash':'PPD',
      collectingMoney:order.payment==='cod'?num(order.codAmount,'COD'):0,codCurrency:'SAR',
      clientDeclaredValue:num(order.declaredValue,'declared value'),clientDeclaredCurrency:'Local',
      productValue,productValueCurrency:'Local',goodsType,length,width,high,
      totalVolume:length*width*high,grossWeight:num(order.weight,'parcel weight',0.001),totalCount:int(order.packageCount,'parcel count')},
    skuInfos,senderInfo:sender,
    consigneeInfo:address(order.receiver,'customer',config.countryCode),
    addressSituation:[{...sender,situationType:required(config.returnAddressSituationType,'return address scenario type',32)}]};
}
function parseLabel(data){
  const tracking=required(data?.expressNo,'iMile waybill number',128);
  const label=required(data?.imileAwb,'iMile waybill PDF',12000000);
  if(!/^[A-Za-z0-9+/=\r\n]+$/.test(label)||!Buffer.from(label,'base64').subarray(0,5).equals(Buffer.from('%PDF-'))){
    const e=new Error('iMile returned an unrecognized label format');e.definite=false;throw e;
  }
  return {trackingNumber:tracking,pdfBase64:label};
}
// config: {endpoint?,customerId,secretKey,productCode,countryCode,returnAddressSituationType,sender,goodsType,pickupRequested}
// fetcher injectable for tests. Errors carry .definite=true only when iMile
// clearly rejected the request (safe to retry); network/unknown errors are not.
function client(config,fetcher){
  const doFetch=fetcher||fetch;
  let base=(config.endpoint||'').trim().replace(/\/+$/,'');
  if(!base)base=endpoints.production;
  if(!/^https:\/\//.test(base)){const e=new Error('Invalid iMile endpoint');e.definite=true;throw e;}
  const customerId=required(config.customerId,'customer ID',100);
  const secret=required(config.secretKey,'sign key',4096);
  async function call(path,param,accessToken){
    const fields={customerId,signMethod:'SHA256',format:'json',version:'1.0.0',timeZone:'+3',timestamp:String(Date.now())};
    if(accessToken)fields.accessToken=accessToken;
    const body={...fields,param,sign:signRequest(secret,fields,param)};
    let response;
    try{
      response=await doFetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
    }catch(err){err.definite=false;throw err;}
    if(!response.ok){const e=new Error('iMile HTTP '+response.status);e.definite=false;throw e;}
    let result;
    try{result=await response.json();}catch(err){err.definite=false;throw err;}
    if(String(result.code)!=='200'){
      const e=new Error('iMile rejected request (code '+String(result.code).slice(0,40)+')'+(result.message?': '+String(result.message).slice(0,200):''));
      e.definite=true;throw e;
    }
    return result.data;
  }
  return {call,base};
}
async function grantToken(config,fetcher){
  const {call}=client(config,fetcher);
  const auth=await call('/auth/accessToken/grant',{grantType:'clientCredential'});
  return required(auth?.accessToken,'access token',5000);
}
// Connection test: requests an access token only. Never creates a shipment.
async function testConnection(config,fetcher){
  await grantToken(config,fetcher);
  return {ok:true};
}
async function createShipment(config,order,fetcher){
  const payload=buildOrder(order,config);
  const {call}=client(config,fetcher);
  const auth=await call('/auth/accessToken/grant',{grantType:'clientCredential'});
  const token=required(auth?.accessToken,'access token',5000);
  const data=await call('/client/order/v2/createOrder',payload,token);
  return parseLabel(data);
}
module.exports={createShipment,testConnection,buildOrder,signRequest,parseLabel};
