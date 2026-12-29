import {createHash} from 'node:crypto';

// Server-only iMile adapter. Never expose credentials or access tokens to the browser.
// API reference: https://developer.imile.com/#/apis/details/1825742952067575809
// Order V2: https://developer.imile.com/#/apis/details/1825424852428337153
const endpoints={test:'https://uat-openapi.52imile.cn',production:'https://openapi.imile.com'};
export function signRequest(secret, fields, param){
  if(!secret)throw new Error('Missing iMile signing key');
  const text=Object.keys(fields).sort().map(k=>k+String(fields[k])).join('');
  return createHash('sha256').update(secret+text+JSON.stringify(param)+secret,'utf8').digest('hex').toUpperCase();
}
function required(value,name,max=200){
  const v=String(value??'').trim();
  if(!v||v.length>max)throw new Error('Missing or invalid '+name);
  return v;
}
function number(value,name,min=0){
  if(value===null||value===undefined||String(value).trim()==='')throw new Error('Missing '+name);
  const n=Number(value);if(!Number.isFinite(n)||n<min)throw new Error('Invalid '+name);return n;
}
function integer(value,name,min=1){const n=number(value,name,min);if(!Number.isSafeInteger(n))throw new Error('Invalid '+name);return n;}
function address(input,type,country){
  const result={contacts:required(input.contacts,'contact'),phone:required(input.phone,'phone',32),addressType:type,country:required(country,'iMile country code',32),city:required(input.city,'city',64),zipCode:required(input.zipCode,'postal code',16),address:required(input.address,'street address',300)};
  for(const key of ['contactCompany','province','area','street','externalNo','internalNo'])if(input[key])result[key]=String(input[key]);
  if(type==='customer'&&input.shortAddress)result.shortAddress=String(input.shortAddress);
  return result;
}
export function buildOrder(order,config){
  const items=order.items;
  if(!Array.isArray(items)||!items.length)throw new Error('At least one product is required');
  const skuInfos=items.map(i=>{
    const out={skuName:required(i.englishName,'English product name'),skuQty:integer(i.quantity,'quantity'),skuDeclaredValue:number(i.unitPrice,'unit price'),skuProductValue:number(i.unitPrice,'unit price')};
    if(i.name)out.skuLocalName=String(i.name);
    if(i.weight!=null&&i.weight!=='')out.skuWeight=number(i.weight,'item weight',0.001);
    return out;
  });
  const length=integer(order.length,'length'),width=integer(order.width,'width'),high=integer(order.height,'height');
  const goodsType=required(order.goodsType,'cargo category',32);
  if(!['Normal','Sensitive','Battery','PureBattery','File','Parcel'].includes(goodsType))throw new Error('Invalid cargo category');
  if(!['prepaid','cod'].includes(order.payment))throw new Error('Invalid payment method');
  const productValue=skuInfos.reduce((sum,i)=>sum+Math.round(i.skuProductValue*100)*i.skuQty,0)/100;
  const sender=address(config.sender,'warehouse',config.countryCode);
  return {orderNo:required(order.orderNo,'order number',64),orderType:'100',
    serviceInfo:{logisticsProductCode:required(config.productCode,'logistics product code',32),deliveryService:'Delivery',pickupService:order.pickupRequested===true?1:0},
    packageInfo:{paymentMethod:order.payment==='cod'?'Cash':'PPD',collectingMoney:order.payment==='cod'?number(order.codAmount,'COD'):0,codCurrency:'SAR',clientDeclaredValue:number(order.declaredValue,'declared value'),clientDeclaredCurrency:'Local',productValue,productValueCurrency:'Local',goodsType,length,width,high,totalVolume:length*width*high,grossWeight:number(order.weight,'parcel weight',0.001),totalCount:integer(order.packageCount,'parcel count')},
    skuInfos,senderInfo:sender,consigneeInfo:address(order.receiver,'customer',config.countryCode),addressSituation:[{...sender,situationType:required(config.returnAddressSituationType,'return address scenario type',32)}]};
}
export function parseLabel(data){
  const tracking=required(data?.expressNo,'iMile waybill number',128);
  const label=required(data?.imileAwb,'iMile waybill PDF',12000000);
  if(!/^[A-Za-z0-9+/=\r\n]+$/.test(label)||!Buffer.from(label,'base64').subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('iMile returned an unrecognized label format; check the waybill in iMile portal before retrying');
  return {trackingNumber:tracking,pdfBase64:label};
}
export function createImileClient(config,fetcher=fetch){
  const environment=config.environment||'test';
  const base=endpoints[environment];
  if(!base)throw new Error('Invalid iMile environment');
  if(environment==='production'&&config.allowProduction!==true)throw new Error('Production shipments not enabled');
  const customerId=required(config.customerId,'customer ID',100),secret=required(config.secretKey,'sign key',2000);
  let token,expires=0;
  async function call(path,param,accessToken){
    const fields={customerId,signMethod:'SHA256',format:'json',version:'1.0.0',timeZone:'+3',timestamp:String(Date.now())};
    if(accessToken)fields.accessToken=accessToken;
    const body={...fields,param,sign:signRequest(secret,fields,param)};
    const response=await fetcher(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(25000)});
    if(!response.ok)throw new Error('iMile HTTP '+response.status+'; verify in portal before retrying a shipment');
    const result=await response.json();
    if(String(result.code)!=='200')throw new Error('iMile rejected request (code '+String(result.code).slice(0,40)+')');
    return result.data;
  }
  async function getToken(){
    if(token&&Date.now()<expires)return token;
    const data=await call('/auth/accessToken/grant',{grantType:'clientCredential'});
    token=required(data?.accessToken,'access token',5000);
    expires=Date.now()+Math.max(0,Math.min(7200,Number(data.expiresIn)||7200)-60)*1000;
    return token;
  }
  return {testConnection:async()=>{await getToken();return {connected:true,environment};},createShipment:async(order)=>{
    const payload=buildOrder(order,config);
    const data=await call('/client/order/v2/createOrder',payload,await getToken());
    return parseLabel(data);
  }};
}
