/* بوليصة مناديب دخون المراد المحلية: ملصق كامل يُلصق على الشحنة.
   لا تتبع شركة شحن خارجية، فلا يُشترط اسم شركة لإصدارها أو طباعتها.
   بوالص الشركات الخارجية الرسمية تبقى كما تصدرها الشركة نفسها. */
function buildWaybillPdf(images,width,height){
  const encoder=new TextEncoder(),chunks=[],offsets=[0];let size=0;
  const add=v=>{const b=typeof v==='string'?encoder.encode(v):v;chunks.push(b);size+=b.length;};
  const obj=(id,body)=>{offsets[id]=size;add(id+' 0 obj\n');add(body);add('\nendobj\n');};
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
  images.forEach((im,i)=>{
    const p=3+i*3,x=p+1,c=p+2;
    obj(p,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+'] /Resources << /XObject << /Img '+x+' 0 R >> >> /Contents '+c+' 0 R >>');
    offsets[x]=size;add(x+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+im.width+' /Height '+im.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+im.bytes.length+' >>\nstream\n');add(im.bytes);add('\nendstream\nendobj\n');
    const drawing='q\n'+width+' 0 0 '+height+' 0 0 cm\n/Img Do\nQ\n';
    obj(c,'<< /Length '+encoder.encode(drawing).length+' >>\nstream\n'+drawing+'endstream');
  });
  const xref=size;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
async function localWaybillPdf(order,format='thermal'){
  const a4=format==='a4', W=a4?1240:800,H=a4?1754:1200, M=48, rows=[
    ['رقم الطلب',order.id],['العميل',order.customer],['جوال العميل',(typeof localPhone==='function'&&localPhone(order.phone))||order.phone],['المدينة',order.city],['الحي',order.district],['الشارع / العنوان التفصيلي',order.street],['العنوان المختصر',order.address],['رابط الموقع',order.mapLink],['الفرع',order.branch],['المندوب',order.courierName],['جوال المندوب',(typeof localPhone==='function'&&localPhone(order.courierPhone))||order.courierPhone],['عدد الطرود',order.parcels||1],['عدد القطع',order.pieces],['طريقة الدفع',order.payMethod],['قيمة الطلب',String(order.value??'—')+' ر.س'],['الأصناف',orderItems(order).map(i=>i.name+' × '+i.quantity).join('، ')],['ملاحظات',order.notes||'لا توجد']
  ];
  const logo=new Image();logo.src='dukhoun-logo.png';
  try{await logo.decode();}catch(e){/* تُطبع البوليصة كاملة حتى لو تعذر تحميل الشعار */}
  const images=[];let canvas,ctx,y;
  function start(){
    canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    if(logo.naturalWidth){const h=105,w=h*logo.naturalWidth/logo.naturalHeight,scaled=Math.min(w,W-2*M);ctx.drawImage(logo,(W-scaled)/2,24,scaled,h*(scaled/w));}
    ctx.textAlign='center';ctx.direction='rtl';ctx.fillStyle='#111';ctx.font='bold 35px Tahoma, Arial';ctx.fillText('بوليصة توصيل - دخون المراد',W/2,175);
    ctx.font='bold 44px Tahoma, Arial';ctx.fillText('طلب رقم '+String(order.id??'—'),W/2,232);
    ctx.strokeStyle='#111';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(M,255);ctx.lineTo(W-M,255);ctx.stroke();y=305;
  }
  function finish(){
    ctx.textAlign='center';ctx.direction='ltr';ctx.font='20px Arial';ctx.fillStyle='#333';ctx.fillText(String(images.length+1),W/2,H-25);
    const bytes=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',0.95).split(',')[1]),c=>c.charCodeAt(0));images.push({bytes,width:W,height:H});
  }
  function line(text,bold){
    if(y>H-85){finish();start();}
    ctx.textAlign='right';ctx.direction='rtl';ctx.font=(bold?'bold ':'')+'29px Tahoma, Arial';ctx.fillStyle='#111';ctx.fillText(text,W-M,y);y+=39;
  }
  start();
  for(const [label,value] of rows){
    ctx.font='29px Tahoma, Arial';
    const text=label+': '+String(value??'').trim();
    let current='';
    for(const word of (text.endsWith(':')?text+' —':text).split(/\s+/)){
      const trial=current?current+' '+word:word;
      if(ctx.measureText(trial).width<=W-2*M){current=trial;continue;}
      if(current)line(current,false);
      current='';
      let rest=word;
      while(ctx.measureText(rest).width>W-2*M){
        let cut=rest.length;
        while(cut>1&&ctx.measureText(rest.slice(0,cut)).width>W-2*M)cut--;
        line(rest.slice(0,cut),false);rest=rest.slice(cut);
      }
      current=rest;
    }
    if(current)line(current,false);y+=5;
  }
  finish();
  return buildWaybillPdf(images,a4?595.28:283.46,a4?841.89:425.20);
}
async function downloadLocalWaybill(id,format='thermal'){
  const found=orders.find(o=>o.id===id);
  if(!found)return;
  const order=typeof orderWithCourier==='function'?orderWithCourier(found):found;
  /* بوليصتنا المحلية لا تتبع شركة شحن: تُطبع كاملة مهما كانت طريقة التوصيل المسجلة. */
  try{
    const blob=await localWaybillPdf(order,format),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=id+'-'+format+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(e){toast('تعذر إنشاء ملف PDF. راجع اتصالك وشعار المتجر.');}
}
