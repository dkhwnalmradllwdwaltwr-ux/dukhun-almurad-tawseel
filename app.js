const titles={
  dashboard:"لوحة التحكم",
  "new-orders":"الطلبات الجديدة",
  "in-transit":"قيد التوصيل",
  orders:"جميع الطلبات",
  create:"إنشاء طلب شحن",
  couriers:"المناديب",
  carriers:"شركات الشحن والربط",
  branches:"الفروع والمستودعات",
  reports:"التقارير",
  users:"المستخدمون والصلاحيات",
  settings:"الإعدادات"
};

let orders=[], couriers=[], branches=[], carriers=[], settings={}, users=[], shipments=[], imileConfig={}, imileUnavailable=false, otoConfig={}, otoUnavailable=false, currentPage='dashboard', profile=null, usersUnavailable=false, editingCourierId=null, editingCarrierCode=null, editingBranchId=null, editingUserId=null;

// ===== اللغة عربي/إنجليزي =====
let lang=localStorage.getItem('dm_lang')||'ar';
const EN={
"توصيل دخون المراد":"Dukhoon Al-Murad Delivery","نظام إدارة الشحن والطلبات والتوصيل":"Shipping, orders and delivery management",
"البريد الإلكتروني":"Email","كلمة المرور":"Password","أدخل كلمة المرور":"Enter password","تسجيل الدخول":"Sign in",
"نسيت كلمة المرور؟":"Forgot password?","ليس لديك حساب؟":"No account?","إنشاء حساب جديد":"Create new account",
"الاسم":"Name","الاسم الكامل":"Full name","8 أحرف على الأقل":"At least 8 characters","إنشاء الحساب":"Create account",
"لديك حساب؟":"Already have an account?","إرسال رابط الاسترجاع":"Send reset link","عودة لتسجيل الدخول":"Back to sign in",
"كلمة المرور الجديدة":"New password","حفظ كلمة المرور الجديدة":"Save new password",
"سجل دخولك بحسابك حسب صلاحيتك، أو أنشئ حساباً جديداً وسيُفعّله المدير":"Sign in with your account according to your role, or create a new account to be activated by the manager",
"إدارة الشحن والتوصيل":"Shipping & delivery management","القائمة الرئيسية":"Main menu","لوحة التحكم":"Dashboard",
"الطلبات الجديدة":"New orders","جميع الطلبات":"All orders","إنشاء طلب شحن":"Create shipment","المناديب":"Couriers",
"شركات الشحن والربط":"Carriers & integration","الفروع والمستودعات":"Branches & warehouses","التقارير":"Reports",
"المستخدمون والصلاحيات":"Users & permissions","الإعدادات":"Settings","نسخة تطوير · الربط الخارجي غير مفعّل":"Development version · external integration off",
"منصة العمليات اللوجستية":"Logistics operations platform","● المدير العام":"● General manager","خروج":"Sign out",
"© توصيل دخون المراد — جميع الحقوق محفوظة":"© Dukhoon Al-Murad Delivery — All rights reserved",
"أهلاً بك في توصيل دخون المراد":"Welcome to Dukhoon Al-Murad Delivery","إدارة عملياتك اللوجستية من مكان واحد":"Manage your logistics from one place",
"تابع الطلبات والفروع والمناديب وشركات الشحن.":"Track orders, branches, couriers and carriers.","إعدادات المدير العام":"General manager settings",
"قيد التوصيل":"In transit","المناديب المسجلون":"Registered couriers","الفروع النشطة":"Active branches","عرض التفاصيل":"View details",
"آخر الطلبات":"Latest orders","إنشاء طلب جديد":"Create new order","لا توجد طلبات بعد. ابدأ بإنشاء أول طلب شحن.":"No orders yet. Create your first shipment.",
"رقم الطلب":"Order no.","العميل":"Customer","الجوال":"Mobile","المدينة":"City","الحي":"District","الشارع":"Street","الأصناف":"Items",
"قيمة الطلب (ر.س)":"Order value (SAR)","شركة الشحن":"Carrier","مندوبنا":"Our courier","المندوب":"Courier","-- بدون مندوب --":"-- No courier --","تم حفظ المندوب على الطلب":"Courier saved on the order","اختر مندوبنا من صف الطلب أولاً، ثم أرسل له واتساب.":"Choose our courier in the order row first, then send WhatsApp.","الحالة":"Status","إجراءات":"Actions","تكرار الطلب":"Repeat order","تعديل الطلب":"Edit order","حفظ التعديلات":"Save changes","تعديل طلب شحن":"Edit shipment","لا يمكن تعديل الطلب بعد إصدار بوليصة شركة الشحن":"The order cannot be edited after a carrier waybill has been issued","واتساب":"WhatsApp",
"جديد":"New","＋ إنشاء طلب":"＋ Create order","لا توجد طلبات للعرض حالياً.":"No orders to show.",
"إضافة مندوب جديد":"Add courier","تعديل بيانات المندوب":"Edit courier","اسم المندوب *":"Courier name *","رقم الجوال (واتساب) *":"Mobile (WhatsApp) *",
"المنطقة / التغطية":"Area / coverage","حفظ التعديل":"Save changes","＋ إضافة المندوب":"＋ Add courier","إلغاء التعديل":"Cancel edit",
"قائمة المناديب":"Couriers list","تعديل":"Edit","حذف":"Delete","لا يوجد مناديب مسجلون بعد. أضف أول مندوب من النموذج أعلاه.":"No couriers yet. Add the first one above.",
"＋ إضافة فرع":"＋ Add branch","إضافة فرع جديد":"Add branch","تعديل الفرع":"Edit branch","اسم الفرع *":"Branch name *","المدينة *":"City *",
"حفظ الفرع":"Save branch","إلغاء":"Cancel","لا توجد فروع بعد. أضف أول فرع من النموذج أعلاه.":"No branches yet. Add the first one above.",
"إضافة مستخدم":"Add user","تعديل المستخدم":"Edit user","اسم المستخدم *":"User name *","البريد الإلكتروني *":"Email *","الصلاحية":"Role",
"مدير عام":"General manager","مدير فرع":"Branch manager","موظف شحن":"Shipping staff","مسؤول مستودع":"Warehouse manager","مندوب":"Courier",
"مفعّل":"Enabled","موقوف":"Disabled","تفعيل":"Enable","إيقاف":"Disable","حفظ المستخدم":"Save user",
"لا يوجد مستخدمون بعد.":"No users yet.","الاسم":"Name",
"المستخدم ينشئ حسابه أولاً من صفحة الدخول (إنشاء حساب جديد) بنفس الإيميل، ثم تضيفه هنا لتفعيله وضبط صلاحيته.":"The user first creates an account on the sign-in page with the same email, then you add them here to activate and set their role.",
"إدارة المستخدمين غير مفعّلة في قاعدة البيانات بعد؛ يلزم تنفيذ ملف SQL المرفق في Supabase.":"User management is not enabled in the database yet; run the attached SQL file in Supabase.",
"إعدادات النظام":"System settings","اسم الشركة *":"Company name *","رقم التواصل":"Contact number","عنوان المرسل":"Sender address",
"حفظ الإعدادات":"Save settings","إدارة شركات الشحن":"Manage carriers","إدارة الفروع":"Manage branches",
"التقارير والإحصائيات":"Reports & statistics","تم الحفظ في قاعدة البيانات":"Saved to database",
"إنشاء طلب شحن جديد":"Create new shipment","حفظ الطلب":"Save order","إضافة صنف":"Add item","＋ إضافة صنف":"＋ Add item","حذف الصنف":"Remove item",
"اسم الصنف *":"Item name *","الكمية *":"Quantity *","سعر الوحدة (ر.س) *":"Unit price (SAR) *","إجمالي الصنف (ر.س)":"Line total (SAR)",
"ر.س":"SAR","ر.س/وحدة":"SAR/unit","رابط البوليصة":"Waybill link","إصدار بوليصة iMile":"Issue iMile waybill","بوليصة iMile PDF":"iMile waybill PDF","تتبع iMile":"Track iMile","إصدار بوليصة OTO":"Issue OTO waybill","بوليصة OTO PDF":"OTO waybill PDF","تتبع OTO":"Track OTO","رقم التتبع":"Tracking number","تم استلامه":"Received","تم استلامه وإرسال رسالة العميل":"Received — send customer message","تم تسليمه":"Delivered","تم رفضه":"Rejected","بوليصة توصيل":"Delivery waybill","جوال المندوب":"Courier mobile","لا يمكن إرسال رسالة العميل: اسم المندوب أو رقم جواله غير مسجل في هذا الطلب. تواصل مع الفرع لإكمال بيانات المندوب ثم أعد فتح الرابط.":"Cannot send the customer message: the courier name or mobile is not recorded on this order. Contact the branch to complete the courier details, then reopen the link.","رقم جوال المندوب غير مسجل في هذا الطلب. أكمل بيانات المندوب أولاً.":"The courier mobile is not recorded on this order. Complete the courier details first."
};
function tr(text){
  if(lang!=='en'||typeof text!=='string')return text;
  const key=text.trim();
  if(EN[key])return text.replace(key,EN[key]);
  let out=text;
  for(const [ar,en] of Object.entries(EN)) if(out.includes(ar)) out=out.split(ar).join(en);
  return out;
}
function translatePage(){
  document.documentElement.lang=lang;
  document.documentElement.dir=lang==='en'?'ltr':'rtl';
  document.title=tr('توصيل دخون المراد');
  for(const id of ['language','language-login']){const el=document.getElementById(id);if(el)el.value=lang;}
  if(lang!=='en')return;
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  for(const n of nodes){const t=tr(n.nodeValue);if(t!==n.nodeValue)n.nodeValue=t;}
  document.querySelectorAll('[placeholder]').forEach(el=>{el.placeholder=tr(el.placeholder);});
}
function setLanguage(value){
  lang=value==='en'?'en':'ar';
  localStorage.setItem('dm_lang',lang);
  if(lang==='ar'){location.reload();return;}
  translatePage();
  const active=document.querySelector('.nav-item.active');
  if(active&&!document.getElementById('app').classList.contains('hidden'))render(active.dataset.page);
}

async function api(action,payload={}){
  const response=await fetch('/api/delivery',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action,payload})});
  const data=await response.json();
  if(!response.ok){
    const error=new Error(data.error||'تعذر الاتصال بالخادم');error.status=response.status;
    if(response.status===401&&!['login','snapshot','signup','reset_password','update_password','courier_waybill','courier_status'].includes(action)&&!document.getElementById('app').classList.contains('hidden'))showLogin('انتهت الجلسة، سجل الدخول من جديد');
    throw error;
  }
  return data;
}
function applySnapshot(data){orders=data.orders||[];couriers=data.couriers||[];branches=data.branches||[];carriers=data.carriers||[];settings=data.settings||{};users=data.users||[];shipments=data.shipments||[];imileConfig=data.imile_config||{};imileUnavailable=!!data.imile_unavailable;otoConfig=data.oto_config||{};otoUnavailable=!!data.oto_unavailable;usersUnavailable=!!data.users_unavailable;if(data.profile){profile=data.profile;const pill=document.getElementById('user-pill');if(pill)pill.textContent='● '+(profile.name||roleLabel(profile.role));}}
async function refreshData(){applySnapshot(await api('snapshot'));}
async function mutate(action,payload,page){
  try{await api(action,payload);await refreshData();toast('تم الحفظ في قاعدة البيانات');render(page);}
  catch(e){toast(e.message);}
}
function escapeItemHtml(v){ return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function money(v){ return Number(v).toFixed(2); }
function orderItems(o){
  if(Array.isArray(o.items)) return o.items;
  return o.item ? [{name:o.item,quantity:Number(o.qty||o.pieces||1),unitPrice:null}] : [];
}
function summarizeItems(items){
  return {pieces:items.reduce((n,i)=>n+i.quantity,0),subtotal:items.reduce((n,i)=>n+Math.round(i.unitPrice*100)*i.quantity,0)/100};
}
function itemRow(){
  return '<div class="item-row fields" style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;margin-bottom:8px;align-items:end"><div class="field span2"><label>اسم الصنف *</label><input data-item-name required placeholder="اسم المنتج أو الخيار"></div><div class="field"><label>الكمية *</label><input data-item-quantity required type="number" min="1" step="1" value="1"></div><div class="field"><label>سعر الوحدة (ر.س) *</label><input data-item-price required type="number" min="0" step="0.01" placeholder="0.00"></div><div class="field"><label>إجمالي الصنف (ر.س)</label><output data-line-total>0.00</output></div><div class="field"><button type="button" class="btn secondary" onclick="removeItemRow(this)">حذف الصنف</button></div></div>';
}
function readItemRows(){
  return Array.from(document.querySelectorAll('#itemRows .item-row'),r=>({
    name:r.querySelector('[data-item-name]').value.trim(),
    quantity:Number(r.querySelector('[data-item-quantity]').value),
    unitPrice:Number(r.querySelector('[data-item-price]').value)
  }));
}
function validItems(items){return items.length>0 && items.every(i=>i.name && Number.isSafeInteger(i.quantity) && i.quantity>0 && Number.isFinite(i.unitPrice) && i.unitPrice>=0);}
function updateItemTotals(force=false){
  const rows=document.querySelectorAll('#itemRows .item-row');
  const items=readItemRows();
  rows.forEach((r,i)=>{const it=items[i];r.querySelector('[data-line-total]').textContent=money(Math.round((it.unitPrice||0)*100)*(it.quantity||0)/100);});
  const total=summarizeItems(items).subtotal;
  document.getElementById('itemsSubtotal').textContent=money(total);
  const value=document.querySelector('#orderForm [name="value"]');
  if(force) delete value.dataset.manual;
  if(!value.dataset.manual) value.value=money(total);
}
function addItemRow(){
  document.getElementById('itemRows').insertAdjacentHTML('beforeend',itemRow());
  updateItemTotals();
}
function removeItemRow(button){
  const rows=document.querySelectorAll('#itemRows .item-row');
  if(rows.length<=1){toast('يجب أن يحتوي الطلب على صنف واحد على الأقل');return;}
  button.closest('.item-row').remove();updateItemTotals();
}
function orderItemsHtml(o,showPrice=true){
  const items=orderItems(o);
  return items.length?items.map(i=>escapeItemHtml(i.name)+' × '+escapeItemHtml(i.quantity)+(showPrice&&i.unitPrice!=null?' — '+money(i.unitPrice)+' ر.س/وحدة':'')).join('<br>'):'—';
}

function normalizePhone(p){
  let d = String(p||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g,'');
  if(d.startsWith('00966')) d=d.slice(5);
  else if(d.startsWith('966')) d=d.slice(3);
  else if(d.startsWith('05')) d=d.slice(1);
  return /^5\d{8}$/.test(d)?'966'+d:'';
}
function localPhone(p){const n=normalizePhone(p);return n?'0'+n.slice(3):'';}

let recoveryToken='';
function showAuth(view){
  for(const v of ['login','signup','reset','new-password'])document.getElementById(v+'-form').classList.toggle('hidden',v!==view);
}
function authMessage(msg){document.getElementById('auth-message').textContent=msg;}
function showLogin(message=''){
  document.getElementById('app').classList.add('hidden');
  document.getElementById('courier-waybill').classList.add('hidden');
  document.getElementById('login').classList.remove('hidden');
  showAuth('login');authMessage(message);
}
function showApp(){
  document.getElementById('login').classList.add('hidden');
  document.getElementById('courier-waybill').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');render('dashboard');
}
async function login(){
  const btn=document.getElementById('login-btn');btn.disabled=true;authMessage('');
  try{applySnapshot(await api('login',{email:document.getElementById('username').value,password:document.getElementById('password').value}));
    document.getElementById('password').value='';
    showApp();
  }catch(e){authMessage(e.message);}finally{btn.disabled=false;}
}
async function restoreSession(){
  if(new URLSearchParams(location.search).get('waybill'))return;
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.get('type')==='recovery'&&hash.get('access_token')){document.getElementById('login').classList.remove('hidden');return;}
  document.getElementById('login').classList.add('hidden');
  document.getElementById('app').classList.add('hidden');
  try{
    applySnapshot(await api('snapshot'));
    showApp();
  }catch(e){
    showLogin(e.status===401?'':'تعذر استعادة الجلسة، سجل الدخول من جديد');
  }
}
async function signup(){
  const btn=document.getElementById('signup-btn');btn.disabled=true;authMessage('');
  try{
    const data=await api('signup',{name:document.getElementById('signup-name').value,email:document.getElementById('signup-email').value,password:document.getElementById('signup-password').value});
    document.getElementById('signup-password').value='';
    showAuth('login');authMessage(data.message);
  }catch(e){authMessage(e.message);}finally{btn.disabled=false;}
}
async function resetPassword(){
  const btn=document.getElementById('reset-btn');btn.disabled=true;authMessage('');
  try{
    const data=await api('reset_password',{email:document.getElementById('reset-email').value});
    showAuth('login');authMessage(data.message);
  }catch(e){authMessage(e.message);}finally{btn.disabled=false;}
}
async function setNewPassword(){
  const btn=document.getElementById('new-password-btn');btn.disabled=true;authMessage('');
  try{
    const data=await api('update_password',{access_token:recoveryToken,password:document.getElementById('new-password').value});
    recoveryToken='';document.getElementById('new-password').value='';
    showAuth('login');authMessage(data.message);
  }catch(e){authMessage(e.message);}finally{btn.disabled=false;}
}
(function initRecovery(){
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.get('type')==='recovery'&&hash.get('access_token')){
    recoveryToken=hash.get('access_token');
    history.replaceState(null,'',location.pathname+location.search);
    showAuth('new-password');authMessage('أدخل كلمة مرور جديدة لحسابك');
  }
})();
async function logout(){
  try{await api('logout');}catch(e){alert('تعذر إنهاء جلسة الخادم. حاول مرة أخرى.');return;}
  orders=[];couriers=[];branches=[];carriers=[];users=[];shipments=[];profile=null;
  showLogin();
}
restoreSession();
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>render(b.dataset.page)));

function toast(msg){
  let t = document.getElementById('toast');
  t.textContent = tr(msg);
  t.style.display = 'block';
  setTimeout(()=>t.style.display='none',2600);
}

function courierForOrder(o){
  if(!o)return null;
  if(o.courierId){
    const byId=couriers.find(x=>String(x.id)===String(o.courierId));
    if(byId)return byId;
  }
  const name=String(o.courierName||'').trim();
  const phone=normalizePhone(o.courierPhone);
  if(!name||name===String(o.carrier||'').trim())return null;
  return couriers.find(x=>String(x.name||'').trim()===name&&(!phone||normalizePhone(x.phone)===phone))
      || couriers.find(x=>phone&&normalizePhone(x.phone)===phone)
      || null;
}
function orderWithCourier(o){
  const order={...o};
  const c=courierForOrder(order);
  if(c){
    order.courierId=c.id;
    order.courierName=c.name||order.courierName||'';
    if(!normalizePhone(order.courierPhone))order.courierPhone=c.phone||'';
  }else if(String(order.courierName||'').trim()===String(order.carrier||'').trim()){
    /* شركة الشحن ليست المندوب: لا نعرضها ولا نستخدمها كمندوب. */
    order.courierName='';order.courierPhone='';
  }
  return order;
}
async function assignOrderCourier(orderId,courierId,select){
  const order=orders.find(x=>String(x.id)===String(orderId));
  if(!order||courierId==='__current')return;
  const courier=courierId?couriers.find(x=>String(x.id)===String(courierId)):null;
  if(courierId&&!courier){toast('المندوب غير موجود في القائمة');render(currentPage);return;}
  if(select)select.disabled=true;
  try{
    await api('assign_order_courier',{
      order_id:String(order.id),
      courier_id:courier?String(courier.id):'',
      courier_name:courier?courier.name:'',
      courier_phone:courier?courier.phone:''
    });
    order.courierId=courier?courier.id:'';
    order.courierName=courier?courier.name:'';
    order.courierPhone=courier?courier.phone:'';
    toast('تم حفظ المندوب على الطلب');
    render(currentPage);
  }catch(e){
    toast(e.message);
    render(currentPage);
  }
}
function orderCourierSelect(o){
  const order=orderWithCourier(o);
  const selected=courierForOrder(order);
  const currentName=String(order.courierName||'').trim();
  const currentOption=!selected&&currentName
    ? `<option value="__current" selected>${escapeItemHtml(currentName)}${order.courierPhone?' ('+escapeItemHtml(localPhone(order.courierPhone)||order.courierPhone)+')':''}</option>`:'';
  return `<select aria-label="مندوبنا" style="min-width:170px;max-width:230px" onchange="assignOrderCourier('${escapeItemHtml(o.id)}',this.value,this)"><option value="" ${!selected&&!currentName?'selected':''}>-- بدون مندوب --</option>${currentOption}${couriers.map(cr=>`<option value="${escapeItemHtml(cr.id)}" ${selected&&String(selected.id)===String(cr.id)?'selected':''}>${escapeItemHtml(cr.name)} (${escapeItemHtml(localPhone(cr.phone)||cr.phone)})</option>`).join('')}</select>`;
}
async function courierWaybillUrl(o){
  const data=await api('courier_link',{order:orderWithCourier(o)});
  return data.url;
}
async function copyWaybillLink(id){
  const o=orders.find(x=>x.id===id);if(!o)return;
  try{const url=await courierWaybillUrl(o);await navigator.clipboard.writeText(url);toast('تم نسخ رابط البوليصة كاملاً');}
  catch(e){toast(e.message);}
}
async function sendWhatsApp(id){
  let found = orders.find(x=>x.id===id);
  if(!found) return;
  let o = orderWithCourier(found);
  let phone = o.courierPhone ? normalizePhone(o.courierPhone) : '';
  if(!phone && o.courierId){
    let c = couriers.find(x=>x.id===o.courierId);
    if(c) phone = normalizePhone(c.phone);
  }
  if(!phone){toast('اختر مندوبنا من صف الطلب أولاً، ثم أرسل له واتساب.');return;}
  let link='';
  try{link=await courierWaybillUrl(o);}
  catch(e){toast(e.message);return;}
  let txt = `*طلب توصيل جديد - دخون المراد*\nرقم الطلب: ${o.id}\nالعميل: ${o.customer}\nالجوال: ${o.phone}\nالمدينة: ${o.city||'—'}\nالحي: ${o.district||'—'}\nالشارع: ${o.street||'—'}\nالعنوان المختصر: ${o.address||'—'}\nرابط الموقع: ${o.mapLink||'—'}\nالفرع: ${o.branch}\nعدد الطرود: ${o.parcels||1}\nعدد القطع: ${o.pieces}\nالأصناف: ${orderItems(o).map(i=>i.name+' × '+i.quantity).join('، ')||'—'}\nقيمة الطلب: ${o.value??'—'} ر.س\nطريقة الدفع: ${o.payMethod||'—'}\nملاحظات: ${o.notes||'لا توجد'}\n\n*رابط البوليصة كاملة (افتحه وأشّر الاستلام ثم التسليم أو الرفض):*\n${link}`;
  let url = `https://wa.me/${phone}?text=${encodeURIComponent(txt)}`;
  window.open(url,'_blank');
}

// ===== صفحة بوليصة المندوب (رابط خاص دون تسجيل دخول) =====
let courierToken='';
function wbRow(label,value){return `<div class="wb-row"><b>${label}</b><span>${escapeItemHtml(value||'—')}</span></div>`;}
function courierCustomerWhatsAppUrl(order){
  const customerPhone=normalizePhone(order.phone);
  const courierName=String(order.courierName||'').trim();
  const courierPhone=localPhone(order.courierPhone);
  /* لا تُرسل رسالة العميل ناقصة: اسم المندوب ورقم جواله شرط، وتُرسل من جوال المندوب نفسه. */
  if(!customerPhone||!courierName||!courierPhone)return '';
  const items=orderItems(order).map(i=>`- ${i.name} × ${i.quantity}`).join('\n')||'—';
  const value=order.value!=null&&order.value!==''?money(order.value)+' ر.س':'—';
  const txt=`السلام عليكم${order.customer?' '+order.customer:''}\nطلبكم من دخون المراد صار لدى المندوب، وهذه بياناته:\nرقم الطلب: ${order.id}\nالأصناف:\n${items}\nقيمة الطلب: ${value}\nطريقة الدفع: ${order.payMethod||'—'}\nالمندوب: ${courierName}\nرقم جوال المندوب: ${courierPhone}\nسوف يصل الطلب خلال نص ساعة إلى 3 ساعات من الآن بإذن الله.`;
  return `https://wa.me/${customerPhone}?text=${encodeURIComponent(txt)}`;
}
function renderCourierWaybill(order){
  orders=[order];
  const status=order.status||'جديد';
  const closed=status==='تم تسليمه'||status==='تم رفضه';
  const received=status==='تم استلامه';
  document.getElementById('courier-waybill').innerHTML=`<div class="waybill-card">
    <img class="wb-logo" src="dukhoun-logo.png" alt="شعار دخون المراد">
    <h1>بوليصة توصيل - دخون المراد</h1>
    <div class="wb-status">حالة الطلب: ${escapeItemHtml(status)}</div>
    <div class="wb-rows">
      ${wbRow('رقم الطلب',order.id)}${wbRow('العميل',order.customer)}${wbRow('جوال العميل',order.phone)}
      ${wbRow('المدينة',order.city)}${wbRow('الحي',order.district)}${wbRow('الشارع / العنوان التفصيلي',order.street)}
      ${wbRow('رمز العنوان المختصر',order.address)}${wbRow('الفرع',order.branch)}${wbRow('شركة الشحن',order.carrier)}${wbRow('المندوب',order.courierName)}${wbRow('جوال المندوب',localPhone(order.courierPhone)||order.courierPhone)}
      ${wbRow('عدد الطرود',String(order.parcels||1))}${wbRow('عدد القطع',String(order.pieces??'—'))}
      ${wbRow('الأصناف',orderItems(order).map(i=>i.name+' × '+i.quantity).join('، '))}
      ${wbRow('قيمة الطلب',(order.value??'—')+' ر.س')}${wbRow('طريقة الدفع',order.payMethod)}${wbRow('ملاحظات',order.notes||'لا توجد')}
    </div>
    <div class="wb-links">
      ${order.phone?`<a class="btn secondary" href="tel:${escapeItemHtml(order.phone)}">اتصال بالعميل</a>`:''}
      ${order.mapLink?`<a class="btn secondary" target="_blank" rel="noopener" href="${escapeItemHtml(order.mapLink)}">فتح موقع العميل</a>`:''}
      <button type="button" class="btn secondary" onclick="downloadLocalWaybill('${escapeItemHtml(order.id)}','thermal')">تنزيل PDF 10×15</button>
      <button type="button" class="btn secondary" onclick="downloadLocalWaybill('${escapeItemHtml(order.id)}','a4')">تنزيل PDF A4</button>
    </div>
    <div class="wb-actions">
      <button type="button" class="btn primary" ${received||closed?'disabled':''} onclick="courierSetStatus('تم استلامه')">${received?'تم استلامه':'تم استلامه وإرسال رسالة العميل'}</button>
      <button type="button" class="btn wb-delivered" ${received?'':'disabled'} onclick="courierSetStatus('تم تسليمه')">تم تسليمه</button>
      <button type="button" class="btn wb-rejected" ${received?'':'disabled'} onclick="courierSetStatus('تم رفضه')">تم رفضه</button>
    </div>
    ${received&&!courierCustomerWhatsAppUrl(order)?`<p class="wb-status" style="background:#fdecec;color:#b91c1c">لا يمكن إرسال رسالة العميل: اسم المندوب أو رقم جواله غير مسجل في هذا الطلب. تواصل مع الفرع لإكمال بيانات المندوب ثم أعد فتح الرابط.</p>`:''}
    <p class="muted" style="text-align:center">${closed?'أُغلق هذا الطلب، شكراً لك.':received?'تم تأشير الاستلام وفتح رسالة العميل جاهزة في واتساب؛ اضغط إرسال داخل واتساب. وبعد التسليم أو الرفض أشّر الحالة هنا وستظهر عند المدير.':'عند استلام الطلب من الفرع اضغط «تم استلامه وإرسال رسالة العميل» مرة واحدة؛ سيُؤشَّر الاستلام وتُفتح رسالة العميل جاهزة في واتساب من هذا الجهاز.'}</p>
  </div>`;
  translatePage();
}
let courierStatusBusy=false;
async function courierSetStatus(status){
  if(courierStatusBusy)return;
  courierStatusBusy=true;
  /* زر واحد مدمج: ضغطة «تم استلامه وإرسال رسالة العميل» تؤشّر الاستلام
     وتفتح رسالة العميل جاهزة في واتساب من الجهاز الذي ضغط، دون ضغطة
     ثانية للفتح. نفتح النافذة فوراً مع الضغطة قبل انتظار الخادم حتى لا
     يحجبها المتصفح، ثم نوجّهها لرابط واتساب بعد نجاح التأشير.
     الحد: دون ربط واتساب رسمي لا تُرسل الرسالة فعلياً من الخادم؛
     الإرسال داخل واتساب بضغطة المندوب. */
  let whatsappWindow=null;
  let whatsappUrl='';
  if(status==='تم استلامه'){
    whatsappUrl=courierCustomerWhatsAppUrl(orders[0]||{});
    if(whatsappUrl)whatsappWindow=window.open('about:blank','_blank');
  }
  try{
    const data=await api('courier_status',{token:courierToken,status});
    const order=orders[0];order.status=data.status;
    renderCourierWaybill(order);
    if(status==='تم استلامه'){
      whatsappUrl=courierCustomerWhatsAppUrl(order)||whatsappUrl;
      if(whatsappUrl){
        if(whatsappWindow&&!whatsappWindow.closed){
          whatsappWindow.location.href=whatsappUrl;
          toast('تم تأشير الاستلام وفتح واتساب العميل بالرسالة الجاهزة');
        }else{
          const opened=window.open(whatsappUrl,'_blank');
          toast(opened?'تم تأشير الاستلام وفتح واتساب العميل بالرسالة الجاهزة':'تم تأشير الاستلام، لكن المتصفح حجب فتح واتساب');
        }
        return;
      }
      toast('تم تأشير الاستلام، لكن اسم المندوب أو رقم جواله غير مسجل لإرسال رسالة العميل');
      return;
    }
    toast('تم تأشير: '+status);
  }catch(e){
    if(whatsappWindow&&!whatsappWindow.closed)whatsappWindow.close();
    toast(e.message);
  }
  finally{courierStatusBusy=false;}
}
(async function initCourierWaybill(){
  const token=new URLSearchParams(location.search).get('waybill');
  if(!token)return;
  courierToken=token;
  document.getElementById('login').classList.add('hidden');
  document.getElementById('app').classList.add('hidden');
  const wrap=document.getElementById('courier-waybill');wrap.classList.remove('hidden');
  wrap.innerHTML='<div class="waybill-card"><h1>بوليصة توصيل - دخون المراد</h1><p class="muted" style="text-align:center">جارٍ تحميل البوليصة…</p></div>';
  try{
    const data=await api('courier_waybill',{token});
    renderCourierWaybill(data.order);
  }catch(e){
    wrap.innerHTML=`<div class="waybill-card"><h1>بوليصة توصيل - دخون المراد</h1><p class="muted" style="text-align:center">${escapeItemHtml(e.message)}</p></div>`;
  }
})();

function printWaybill(id){downloadLocalWaybill(id,'thermal');}
function editCourier(id){ editingCourierId=id; render('couriers'); }
function cancelEditCourier(){ editingCourierId=null; render('couriers'); }
async function deleteCourier(id){
  if(!confirm('إيقاف هذا المندوب؟ ستبقى الطلبات السابقة محفوظة.'))return;
  editingCourierId=null;await mutate('disable_courier',{id},'couriers');
}
function customerHistory(){
  const customers=new Map();
  for(const order of orders){
    const key=normalizePhone(order.phone);
    if(key && !customers.has(key))customers.set(key,order);
  }
  return Array.from(customers.values());
}
function newOrderNumber(){
  let max=0;
  for(const o of orders){const n=/^\d+$/.test(String(o.id))?Number(o.id):0;if(Number.isSafeInteger(n)&&n>max)max=n;}
  let next=max+1;
  while(orders.some(o=>String(o.id)===String(next)))next++;
  return String(next);
}
function fillOrderFields(form,order,fields){
  for(const name of fields){
    const input=form.elements.namedItem(name);
    if(input && order[name]!=null){
      if(input.tagName!=='SELECT'||Array.from(input.options).some(o=>o.value===String(order[name])))input.value=String(order[name]);
    }
  }
}
const customerFields=['customer','phone','street','address','mapLink','city','district'];
function selectPreviousCustomer(index){
  if(index==='')return;
  const order=customerHistory()[Number(index)];
  if(order)fillOrderFields(document.getElementById('orderForm'),order,customerFields);
}
function repeatOrder(index){
  const original=orders[index];if(original)render('create',original);
}
/* بوليصة شركة شحن صادرة (iMile أو غيرها) تمنع التعديل؛ بوليصتنا المحلية لا تمنعه. */
function carrierWaybillIssued(o){
  return !!o&&shipments.some(x=>String(x.order_id)===String(o.id)&&x.state==='created');
}
function editOrder(index){
  const original=orders[index];if(!original)return;
  if(carrierWaybillIssued(original)){toast('لا يمكن تعديل الطلب بعد إصدار بوليصة شركة الشحن');return;}
  render('create',orderWithCourier(original),'edit');
}
function prefillRepeatOrder(form,original,mode){
  fillOrderFields(form,original,[...customerFields,'payMethod','branch','carrier','courierId','length','width','height','weight','parcels','notes']);
  const items=orderItems(original);
  const container=document.getElementById('itemRows');
  container.innerHTML=Array.from({length:Math.max(1,items.length)},()=>itemRow()).join('');
  container.querySelectorAll('.item-row').forEach((row,index)=>{
    const item=items[index];if(!item)return;
    row.querySelector('[data-item-name]').value=item.name||'';
    row.querySelector('[data-item-quantity]').value=item.quantity||1;
    row.querySelector('[data-item-price]').value=item.unitPrice==null?'':item.unitPrice;
  });
  updateItemTotals(true);
  if(original.value!=null && original.value!=='' && Number.isFinite(Number(original.value))){
    const value=form.elements.namedItem('value');
    value.value=money(original.value);value.dataset.manual='1';
  }
  document.getElementById('repeatNotice').textContent=mode==='edit'
    ?'أنت تعدّل الطلب رقم '+original.id+'؛ عدّل البيانات ثم احفظ وستبقى على نفس رقم الطلب.'
    :'تم نسخ بيانات الطلب '+original.id+'؛ راجع الأصناف وطريقة الدفع وقيمة الطلب ثم احفظ لإنشاء شحنة مستقلة.';
}
function render(page,repeatSource=null,mode=null){renderPage(page,repeatSource,mode);translatePage();}
function renderPage(page,repeatSource=null,mode=null){currentPage=page;
  document.getElementById('page-title').textContent = titles[page];
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  let c = document.getElementById('content');

  if(page==='dashboard'){
    c.innerHTML = `<div class="welcome"><div><div class="gold">أهلاً بك في توصيل دخون المراد</div><h3>إدارة عملياتك اللوجستية من مكان واحد</h3><p>تابع الطلبات والفروع والمناديب وشركات الشحن.</p></div><button class="btn secondary" type="button" onclick="render(\'settings\')">إعدادات المدير العام</button></div><div class="grid">${[['الطلبات الجديدة',orders.filter(x=>x.status==='جديد').length,'✚','new-orders'],['قيد التوصيل',orders.filter(x=>x.status==='قيد التوصيل'||x.status==='تم استلامه').length,'⇢','in-transit'],['المناديب المسجلون',couriers.length,'✓','couriers'],['الفروع النشطة',branches.length,'⌖','branches']].map(x=>`<button type="button" class="stat" style="text-align:right;cursor:pointer;font:inherit;color:inherit" onclick="render(\'${x[3]}\')"><span class="stat-icon">${x[2]}</span><div class="label">${x[0]}</div><strong>${x[1]}</strong><small>عرض التفاصيل</small></button>`).join('')}</div><div class="panel"><div class="panel-head"><h3>آخر الطلبات</h3><button class="btn secondary" onclick="render('create')">إنشاء طلب جديد</button></div>${orders.length?ordersTable(orders):'<div class="empty">لا توجد طلبات بعد. ابدأ بإنشاء أول طلب شحن.</div>'}</div>`;
  }
  else if(page==='create'){
    let courierOptions = couriers.map(cr=>`<option value="${cr.id}">${escapeItemHtml(cr.name)} (${escapeItemHtml(cr.phone)})${cr.area?' - '+escapeItemHtml(cr.area):''}</option>`).join('');
    const editing=mode==='edit'&&repeatSource;
    c.innerHTML = `<div class="form-card"><h3>${editing?'تعديل طلب شحن رقم '+escapeItemHtml(repeatSource.id):'إنشاء طلب شحن جديد'}</h3><p class="muted" id="repeatNotice">قم بتعبئة بيانات المستلم ومواصفات الشحنة لإصدار الطلب.</p><form id="orderForm" style="display:flex;flex-direction:column;gap:20px;">
    
    <div style="background:#fdfdfd;padding:16px;border:1px solid #e2e8f0;border-radius:8px;">
      <h4 style="margin:0 0 12px 0;padding-bottom:8px;border-bottom:1px solid #e2e8f0;color:#c0a062;">الخطوة 1: بيانات المستلم</h4>
      <div class="fields">
        <div class="field span2"><label>اختيار عميل سابق (اختياري)</label><select onchange="selectPreviousCustomer(this.value)"><option value="">عميل جديد / إدخال يدوي</option>${customerHistory().map((o,i)=>`<option value="${i}">${escapeItemHtml(o.customer||"عميل")} — ${escapeItemHtml(o.phone)}</option>`).join("")}</select><small class="muted">يتم حفظ بيانات العملاء تلقائياً من الطلبات السابقة.</small></div>
        <div class="field"><label>اسم العميل *</label><input name="customer" required></div>
        <div class="field"><label>رقم الجوال *</label><input name="phone" required inputmode="tel" dir="ltr" placeholder="05xxxxxxxx أو 9665xxxxxxxx"></div>
        <div class="field span2"><label>العنوان التفصيلي</label><input name="street" placeholder="اسم الشارع أو رقم المبنى"></div>
        <div class="field"><label>رمز العنوان المختصر</label><input name="address" placeholder="مثال: RRRD2929"></div>
        <div class="field"><label>رابط الموقع (خرائط Google)</label><input name="mapLink" placeholder="https://maps.google.com/..."></div>
        <div class="field"><label>المدينة</label><input name="city" placeholder="مثال: الرياض"></div>
        <div class="field"><label>الحي</label><input name="district" placeholder="مثال: نمار"></div>
      </div>
    </div>

    <div style="background:#fdfdfd;padding:16px;border:1px solid #e2e8f0;border-radius:8px;">
      <h4 style="margin:0 0 12px 0;padding-bottom:8px;border-bottom:1px solid #e2e8f0;color:#c0a062;">الخطوة 2: معلومات الطلب والمنتجات</h4>
      <div class="fields">
        <div class="field"><label>رقم الطلب (تلقائي)</label><input name="orderNum" readonly value="${editing?escapeItemHtml(repeatSource.id):newOrderNumber()}"></div>
        <div class="field"><label>قيمة الطلب النهائية (ر.س)</label><input name="value" type="number" min="0" required step="0.01" value="0.00"><small class="muted">تُحسب تلقائياً ويمكن تعديلها للشحن والخصومات.</small></div>
        <div class="field"><label>طريقة الدفع</label><select name="payMethod"><option>دفع إلكتروني</option><option>الدفع عند الاستلام</option></select></div>
        <div class="field span2"><label>الأصناف</label><div id="itemRows">${itemRow()}</div><button type="button" class="btn secondary" onclick="addItemRow()">＋ إضافة صنف</button><p><b>إجمالي الأصناف: <output id="itemsSubtotal">0.00</output> ر.س</b> <button type="button" class="btn secondary" onclick="updateItemTotals(true)">مطابقة قيمة الطلب بالإجمالي</button></p></div>
        <div class="field span2"><label>ملاحظات الشحنة</label><textarea name="notes" placeholder="تعليمات إضافية للتوصيل"></textarea></div>
      </div>
    </div>

    <div style="background:#fdfdfd;padding:16px;border:1px solid #e2e8f0;border-radius:8px;">
      <h4 style="margin:0 0 12px 0;padding-bottom:8px;border-bottom:1px solid #e2e8f0;color:#c0a062;">الخطوة 3: الطرود والوجهة</h4>
      <div class="fields">
        <div class="field"><label>فرع الاستلام</label><select name="branch">${branches.map(b=>`<option>${escapeItemHtml(b.name)}</option>`).join('')}</select></div>
        <div class="field"><label>طريقة التوصيل</label><select name="carrier">${carriers.map(b=>`<option>${escapeItemHtml(b.name)}</option>`).join('')}</select></div>
        <div class="field span2"><label>اختيار مندوبنا (مستقل عن شركة الشحن، لتوجيه طلب الواتساب)</label><select name="courierId"><option value="">-- بدون تحديد مندوب --</option>${courierOptions}</select></div>
        <div class="field"><label>الطول (سم) - اختياري</label><input name="length" type="number" min="0" placeholder="مثال: 20"></div>
        <div class="field"><label>العرض (سم) - اختياري</label><input name="width" type="number" min="0" placeholder="مثال: 20"></div>
        <div class="field"><label>الارتفاع (سم) - اختياري</label><input name="height" type="number" min="0" placeholder="مثال: 15"></div>
        <div class="field"><label>الوزن (كجم)</label><input name="weight" type="number" min="0.1" required step="0.1" value="1.0"></div><div class="field"><label>عدد الطرود</label><input name="parcels" type="number" min="1" max="100" step="1" required value="1"></div>
      </div>
    </div>

    <div class="fields span2 actions"><button class="btn primary">${editing?'حفظ التعديلات':'حفظ الطلب'}</button><button type="button" class="btn secondary" onclick="render('dashboard')">إلغاء</button></div>
    
    </form></div>`;
    const orderForm=document.getElementById('orderForm');
    document.getElementById('itemRows').addEventListener('input',()=>updateItemTotals());
    orderForm.elements.value.addEventListener('input',e=>e.target.dataset.manual='1');
    updateItemTotals();
    if(repeatSource)prefillRepeatOrder(orderForm,repeatSource,mode);
    orderForm.onsubmit = async e => {
      e.preventDefault();
      let d = Object.fromEntries(new FormData(e.target));
      const items=readItemRows();
      const phone=localPhone(d.phone);
      if(!phone){toast('رقم الجوال غير صالح: أدخله بصيغة 05xxxxxxxx أو 9665xxxxxxxx');orderForm.elements.phone.focus();return;}
      d.phone=phone;
      if(!validItems(items)){toast('راجع أسماء الأصناف والكميات والأسعار');return;}
      const totals=summarizeItems(items);
      let selected = couriers.find(cr=>cr.id===d.courierId);
      const order={
        ...d,
        id: editing ? String(repeatSource.id) : newOrderNumber(),
        items,
        itemsSubtotal: totals.subtotal,
        pieces: totals.pieces,
        courierName: selected ? selected.name : '',
        courierPhone: selected ? selected.phone : '',
        status: editing ? (repeatSource.status||'جديد') : 'جديد'
      };
      const btn=orderForm.querySelector('button.btn.primary');btn.disabled=true;
      try{
        await api(editing?'update_order':'create_order',order);
        if(editing){
          /* مزامنة اختيار المندوب حتى لا يغطي الاختيار القديم على التعديل. */
          try{await api('assign_order_courier',{order_id:order.id,courier_id:selected?selected.id:'',courier_name:selected?selected.name:'',courier_phone:selected?selected.phone:''});}
          catch(e){toast('حُفظ التعديل، لكن تعذر تحديث اختيار المندوب: '+e.message);}
        }
        await refreshData();
        toast(editing?'تم حفظ تعديلات الطلب رقم '+order.id:'تم حفظ الطلب في قاعدة البيانات');
        render('dashboard');
      }catch(e){toast(e.message);}finally{btn.disabled=false;}
    };
  }
  else if(page==='orders'||page==='new-orders'||page==='in-transit'){
    let list = page==='new-orders'?orders.filter(x=>x.status==='جديد'):page==='in-transit'?orders.filter(x=>x.status==='قيد التوصيل'||x.status==='تم استلامه'):orders;
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>${titles[page]}</h3><button class="btn primary" onclick="render('create')">＋ إنشاء طلب</button></div>${list.length?ordersTable(list):'<div class="empty">لا توجد طلبات للعرض حالياً.</div>'}</div>`;
  }
  else if(page==='couriers'){
    let ed = editingCourierId ? couriers.find(x=>x.id===editingCourierId) : null;
    c.innerHTML = `<div class="form-card" style="margin-bottom:18px"><h3>${ed?'تعديل بيانات المندوب':'إضافة مندوب جديد'}</h3><form id="courierForm" class="fields"><div class="field"><label>اسم المندوب *</label><input name="name" required value="${escapeItemHtml(ed?ed.name:'')}" placeholder="مثال: أحمد محمد"></div><div class="field"><label>رقم الجوال (واتساب) *</label><input name="phone" required value="${escapeItemHtml(ed?ed.phone:'')}" placeholder="05xxxxxxxx"></div><div class="field span2"><label>المنطقة / التغطية</label><input name="area" value="${escapeItemHtml(ed?(ed.area||''):'')}" placeholder="مثال: جنوب وغرب الرياض"></div><div class="span2 actions"><button class="btn primary">${ed?'حفظ التعديل':'＋ إضافة المندوب'}</button>${ed?'<button type="button" class="btn secondary" onclick="cancelEditCourier()">إلغاء التعديل</button>':''}</div></form></div>
    <div class="panel"><div class="panel-head"><h3>قائمة المناديب (${couriers.length})</h3></div>${couriers.length?`<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>الجوال</th><th>المنطقة</th><th>إجراءات</th></tr></thead><tbody>${couriers.map(cr=>`<tr><td>${escapeItemHtml(cr.name)}</td><td dir="ltr">${escapeItemHtml(cr.phone)}</td><td>${escapeItemHtml(cr.area||'—')}</td><td style="white-space:nowrap"><button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="editCourier('${cr.id}')">تعديل</button> <button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px;color:#b91c1c" onclick="deleteCourier('${cr.id}')">حذف</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">لا يوجد مناديب مسجلون بعد. أضف أول مندوب من النموذج أعلاه.</div>'}</div>`;
    document.getElementById('courierForm').onsubmit = async e => {
      e.preventDefault();
      let d = Object.fromEntries(new FormData(e.target));
      const row={id:ed?ed.id:'CR-'+crypto.randomUUID(),...d};
      editingCourierId=null;await mutate('save_courier',row,'couriers');
    };
  }
  else if(page==='carriers'){
    const selected=carriers.find(x=>x.code===editingCarrierCode);
    const isNew=editingCarrierCode==='__new';
    const state=cr=>{
      if(cr.code==='local')return 'توصيل داخلي';
      const tc=cr.code==='imile'?imileConfig:(cr.code==='oto'?otoConfig:null);
      if(tc&&tc._test_status){
        const when=tc._test_at?' — آخر اختبار '+new Date(tc._test_at).toLocaleString('ar-SA'):'';
        if(tc._test_status==='connected')return 'متصل — نجح اختبار الربط'+when;
        if(tc._test_status==='partial')return 'الربط ناجح — ينقص إعدادات الإصدار'+when;
        if(tc._test_status==='failed')return 'فشل اختبار الربط — راجع بيانات الربط'+when;
        if(tc._test_status==='incomplete')return 'بيانات ناقصة — أكملها ثم اختبر الربط'+when;
      }
      return cr.enabled?'متصل':(cr.has_api_key||cr.has_api_secret||cr.has_login_password?'بيانات محفوظة — بانتظار اختبار الربط':'غير مفعّل — يحتاج بيانات الربط');
    };
    c.innerHTML=`<div class="panel"><div class="panel-head"><h3>شركات الشحن والربط</h3><button class="btn primary" type="button" onclick="addCarrier()">＋ إضافة شركة شحن</button></div>
      <div class="branch-list">${carriers.map((cr,i)=>`<div class="branch"><b>${escapeItemHtml(cr.name)}</b><p>${escapeItemHtml(cr.code)} · ${state(cr)}</p>${(cr.code==='imile'&&imileConfig._test_message)||(cr.code==='oto'&&otoConfig._test_message)?`<small class="muted">${escapeItemHtml(cr.code==='oto'?otoConfig._test_message:imileConfig._test_message)}</small><br>`:''}${cr.code==='local'?'<small class="muted">بوليصة بشعار دخون المراد</small>':`<button class="btn secondary" type="button" onclick="openCarrier(${i})">إعدادات الربط / تعديل</button>${cr.code==='imile'?` <button class="btn primary" type="button" onclick="testImile(this)">اختبار الربط</button>`:cr.code==='oto'?` <button class="btn primary" type="button" onclick="testOto(this)">اختبار الربط</button>`:''}`}</div>`).join('')}</div>
      ${(selected||isNew)?`<div class="form-card" style="margin-top:18px"><h3>${isNew?'إضافة شركة شحن جديدة':'إعدادات ربط '+escapeItemHtml(selected.name)}</h3><p class="muted">${selected&&selected.code==='imile'?'ربط iMile موصّل: احفظ بيانات الربط هنا وإعدادات iMile تحتها، ثم أصدر البوليصة من جدول الطلبات.':selected&&selected.code==='oto'?'ربط OTO موصّل: ضع Refresh Token من حساب OTO (Settings ثم API Integrations ثم Connect) في خانة API Key، ورابط API هو https://api.tryoto.com أو اتركه فارغاً، واحفظ إعدادات OTO تحتها، ثم اختبر الربط وأصدر البوليصة من جدول الطلبات.':'يمكن حفظ بيانات الشركة الآن. لا تُرسل طلبات للشركة قبل تطوير الموصل واختباره.'}</p>
      <form id="carrierForm" class="fields">
      <div class="field"><label>اسم الشركة *</label><input name="name" required maxlength="150" value="${escapeItemHtml(selected?.name||'')}"></div>
      <div class="field"><label>رمز الشركة بالإنجليزية *</label><input name="code" required pattern="[a-z][a-z0-9_-]{1,31}" maxlength="32" value="${escapeItemHtml(selected?.code||'')}" ${selected?'readonly':''} dir="ltr" placeholder="imile"></div>
      <div class="field span2"><label>رابط API الرسمي (Endpoint)</label><input type="url" name="endpoint" maxlength="500" value="${escapeItemHtml(selected?.endpoint||'')}" dir="ltr" placeholder="https://api.example.com"></div>
      <div class="field span2"><label>رقم الحساب / Client ID / App ID</label><input name="client_id" maxlength="200" value="${escapeItemHtml(selected?.client_id||'')}" dir="ltr"></div>
      <div class="field"><label>اسم مستخدم حساب شركة الشحن</label><input name="login_username" maxlength="254" autocomplete="off" value="${escapeItemHtml(selected?.login_username||'')}" dir="ltr"></div>
      <div class="field"><label>كلمة مرور حساب شركة الشحن</label><input name="login_password" type="password" autocomplete="new-password" maxlength="4096" placeholder="${selected?.has_login_password?'محفوظة — اتركها فارغة للإبقاء عليها':'إن كانت مطلوبة للربط'}"></div>
      <div class="field"><label>API Key</label><input name="api_key" type="password" autocomplete="new-password" maxlength="4096" placeholder="${selected?.has_api_key?'محفوظ — اتركه فارغًا للإبقاء عليه':'أدخل المفتاح'}"></div>
      <div class="field"><label>API Secret</label><input name="api_secret" type="password" autocomplete="new-password" maxlength="4096" placeholder="${selected?.has_api_secret?'محفوظ — اتركه فارغًا للإبقاء عليه':'إن وُجد'}"></div>
      <p class="muted span2">تُحفظ المفاتيح مشفّرة ولا تُعرض مجددًا. اترك خانات الأسرار فارغة إذا لم ترغب باستبدالها.</p>
      <div class="span2 actions"><button class="btn primary" type="submit">حفظ بيانات الربط</button><button class="btn secondary" type="button" onclick="closeCarrier()">إلغاء</button></div>
      </form>
      ${selected&&selected.code==='imile'?`<form id="imileConfigForm" class="fields" style="margin-top:18px">
      <h3 class="span2">إعدادات إصدار iMile</h3>
      ${imileUnavailable?'<p class="muted span2">يلزم تنفيذ ملف SQL الخاص بربط iMile في Supabase أولاً.</p>':''}
      <div class="field"><label>كود منتج الشحن من iMile *</label><input name="product_code" required maxlength="200" dir="ltr" value="${escapeItemHtml(imileConfig.product_code||'')}"></div>
      <div class="field"><label>كود سيناريو عنوان الإرجاع *</label><input name="return_situation_type" required maxlength="200" dir="ltr" value="${escapeItemHtml(imileConfig.return_situation_type||'')}"></div>
      <div class="field"><label>كود الدولة</label><input name="country_code" maxlength="200" dir="ltr" value="${escapeItemHtml(imileConfig.country_code||'SA')}"></div>
      <div class="field"><label>نوع البضاعة</label><select name="goods_type">${['Normal','Sensitive','Battery','PureBattery','File','Parcel'].map(g=>`<option ${imileConfig.goods_type===g?'selected':''}>${g}</option>`).join('')}</select></div>
      <div class="field"><label>اسم المرسل *</label><input name="sender_name" required maxlength="200" value="${escapeItemHtml(imileConfig.sender_name||settings.company_name||'')}"></div>
      <div class="field"><label>جوال المرسل *</label><input name="sender_phone" required maxlength="200" dir="ltr" value="${escapeItemHtml(imileConfig.sender_phone||settings.support_phone||'')}"></div>
      <div class="field"><label>مدينة المرسل *</label><input name="sender_city" required maxlength="200" value="${escapeItemHtml(imileConfig.sender_city||'الرياض')}"></div>
      <div class="field"><label>الرمز البريدي للمرسل *</label><input name="sender_postal" required maxlength="200" dir="ltr" value="${escapeItemHtml(imileConfig.sender_postal||'')}"></div>
      <div class="field span2"><label>عنوان المرسل *</label><input name="sender_address" required maxlength="500" value="${escapeItemHtml(imileConfig.sender_address||settings.sender_address||'')}"></div>
      <div class="field"><label>حي المرسل</label><input name="sender_area" maxlength="200" value="${escapeItemHtml(imileConfig.sender_area||'')}"></div>
      <div class="field"><label>رمز بريدي افتراضي للعميل</label><input name="receiver_postal_default" maxlength="200" dir="ltr" value="${escapeItemHtml(imileConfig.receiver_postal_default||'')}"></div>
      <div class="span2 actions"><button class="btn primary" type="submit">حفظ إعدادات iMile</button><button class="btn secondary" type="button" onclick="testImile(this)">اختبار الربط</button></div>
      </form>`:''}
      ${selected&&selected.code==='oto'?`<form id="otoConfigForm" class="fields" style="margin-top:18px">
      <h3 class="span2">إعدادات إصدار OTO</h3>
      ${otoUnavailable?'<p class="muted span2">يلزم تنفيذ ملف SQL الخاص بربط OTO في Supabase أولاً.</p>':''}
      <div class="field"><label>كود موقع الاستلام Pickup Location Code *</label><input name="pickup_location_code" required maxlength="200" dir="ltr" value="${escapeItemHtml(otoConfig.pickup_location_code||'')}" placeholder="من مستودعات حساب OTO"></div>
      <div class="field"><label>رقم خيار التوصيل Delivery Option ID</label><input name="delivery_option_id" maxlength="200" dir="ltr" inputmode="numeric" value="${escapeItemHtml(otoConfig.delivery_option_id||'')}" placeholder="اتركه فارغاً لاختيار أرخص خيار متاح"></div>
      <div class="field"><label>كود الدولة</label><input name="country_code" maxlength="200" dir="ltr" value="${escapeItemHtml(otoConfig.country_code||'SA')}"></div>
      <div class="field"><label>العملة</label><input name="currency" maxlength="200" dir="ltr" value="${escapeItemHtml(otoConfig.currency||'SAR')}"></div>
      <p class="muted span2">إذا تركت رقم خيار التوصيل فارغاً يختار التطبيق أرخص شركة متاحة للطلب من خيارات OTO عند الإصدار.</p>
      <div class="span2 actions"><button class="btn primary" type="submit">حفظ إعدادات OTO</button><button class="btn secondary" type="button" onclick="testOto(this)">اختبار الربط</button></div>
      </form>`:''}
      </div>`:''}</div>`;
    const imileForm=document.getElementById('imileConfigForm');
    if(imileForm)imileForm.onsubmit=async e=>{e.preventDefault();const btn=imileForm.querySelector('button[type=submit]');btn.disabled=true;
      try{await api('save_imile_config',{config:Object.fromEntries(new FormData(imileForm))});await refreshData();render('carriers');toast('تم حفظ إعدادات iMile');}
      catch(e){toast(e.message);}finally{btn.disabled=false;}};
    const otoForm=document.getElementById('otoConfigForm');
    if(otoForm)otoForm.onsubmit=async e=>{e.preventDefault();const btn=otoForm.querySelector('button[type=submit]');btn.disabled=true;
      try{await api('save_oto_config',{config:Object.fromEntries(new FormData(otoForm))});await refreshData();render('carriers');toast('تم حفظ إعدادات OTO');}
      catch(e){toast(e.message);}finally{btn.disabled=false;}};
    const form=document.getElementById('carrierForm');
    if(form)form.onsubmit=async e=>{
      e.preventDefault();const payload=Object.fromEntries(new FormData(form)),btn=form.querySelector('button[type=submit]');
      btn.disabled=true;
      try{await api(isNew?'create_carrier':'save_carrier',payload);form.elements.login_password.value='';form.elements.api_key.value='';form.elements.api_secret.value='';await refreshData();editingCarrierCode=payload.code;render('carriers');toast(selected&&selected.code==='imile'?'تم حفظ بيانات ربط iMile':selected&&selected.code==='oto'?'تم حفظ بيانات ربط OTO':'تم حفظ بيانات الشركة — الربط الخارجي بانتظار الاختبار');}
      catch(e){toast(e.message);}finally{btn.disabled=false;}
    };
  }
  else if(page==='branches'){
    const ed=editingBranchId!=null?branches.find(b=>String(b.id)===String(editingBranchId)):null;
    c.innerHTML=`<div class="form-card" style="margin-bottom:18px"><h3>${ed?'تعديل الفرع':'إضافة فرع جديد'}</h3><form id="branchForm" class="fields"><div class="field"><label>اسم الفرع *</label><input name="name" required maxlength="200" value="${escapeItemHtml(ed?ed.name:'')}"></div><div class="field"><label>المدينة *</label><input name="city" required maxlength="100" value="${escapeItemHtml(ed?ed.city:'')}"></div><div class="span2 actions"><button class="btn primary">${ed?'حفظ التعديل':'＋ إضافة فرع'}</button>${ed?'<button type="button" class="btn secondary" onclick="cancelEditBranch()">إلغاء</button>':''}</div></form></div>
    <div class="panel"><div class="panel-head"><h3>الفروع والمستودعات (${branches.length})</h3></div>${branches.length?`<div class="branch-list">${branches.map(b=>`<div class="branch"><b>${escapeItemHtml(b.name)}</b><p>${escapeItemHtml(b.city)}</p><button type="button" class="btn secondary" onclick="editBranch('${escapeItemHtml(b.id)}')">تعديل</button> <button type="button" class="btn secondary" style="color:#b91c1c" onclick="deleteBranch('${escapeItemHtml(b.id)}')">حذف</button></div>`).join('')}</div>`:'<div class="empty">لا توجد فروع بعد. أضف أول فرع من النموذج أعلاه.</div>'}</div>`;
    document.getElementById('branchForm').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));editingBranchId=null;await mutate('save_branch',{id:ed?String(ed.id):'',...d},'branches');};
  }
  else if(page==='users'){
    const ed=editingUserId?users.find(u=>String(u.id)===String(editingUserId)):null;
    const roles=[['admin','مدير عام'],['branch_manager','مدير فرع'],['shipping_staff','موظف شحن'],['warehouse','مسؤول مستودع'],['courier','مندوب']];
    c.innerHTML=`<div class="form-card" style="margin-bottom:18px"><h3>${ed?'تعديل المستخدم':'إضافة مستخدم'}</h3><p class="muted">المستخدم ينشئ حسابه أولاً من صفحة الدخول (إنشاء حساب جديد) بنفس الإيميل، ثم تضيفه هنا لتفعيله وضبط صلاحيته.</p>${usersUnavailable?'<p class="muted">إدارة المستخدمين غير مفعّلة في قاعدة البيانات بعد؛ يلزم تنفيذ ملف SQL المرفق في Supabase.</p>':''}<form id="userForm" class="fields"><div class="field"><label>اسم المستخدم *</label><input name="name" required maxlength="200" value="${escapeItemHtml(ed?ed.name:'')}"></div><div class="field"><label>البريد الإلكتروني *</label><input name="email" type="email" required maxlength="254" dir="ltr" value="${escapeItemHtml(ed?ed.email:'')}"></div><div class="field"><label>الصلاحية</label><select name="role">${roles.map(r=>`<option value="${r[0]}" ${ed&&ed.role===r[0]?'selected':''}>${r[1]}</option>`).join('')}</select></div><div class="field"><label>الحالة</label><select name="enabled"><option value="true" ${!ed||ed.enabled?'selected':''}>مفعّل</option><option value="false" ${ed&&!ed.enabled?'selected':''}>موقوف</option></select></div><div class="span2 actions"><button class="btn primary">حفظ المستخدم</button>${ed?'<button type="button" class="btn secondary" onclick="cancelEditUser()">إلغاء</button>':''}</div></form></div>
    <div class="panel"><div class="panel-head"><h3>المستخدمون والصلاحيات (${users.length})</h3></div>${users.length?`<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>البريد الإلكتروني</th><th>الصلاحية</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${users.map(u=>`<tr><td>${escapeItemHtml(u.name||'—')}</td><td dir="ltr">${escapeItemHtml(u.email||'—')}</td><td>${escapeItemHtml(roleLabel(u.role))}</td><td>${u.enabled?'مفعّل':'موقوف'}</td><td style="white-space:nowrap"><button type="button" class="btn secondary" onclick="editUser('${escapeItemHtml(u.id)}')">تعديل</button> <button type="button" class="btn secondary" onclick="toggleUser('${escapeItemHtml(u.id)}')">${u.enabled?'إيقاف':'تفعيل'}</button> <button type="button" class="btn secondary" style="color:#b91c1c" onclick="deleteUser('${escapeItemHtml(u.id)}')">حذف</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">لا يوجد مستخدمون بعد.</div>'}</div>`;
    document.getElementById('userForm').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));editingUserId=null;await mutate('save_user',{id:ed?String(ed.id):'',name:d.name,email:d.email,role:d.role,enabled:d.enabled==='true'},'users');};
  }
  else if(page==='reports'){
    c.innerHTML = `<div class="panel"><h3>التقارير والإحصائيات</h3><div class="empty">تقارير الطلبات والتسليم وأداء الفروع والمناديب ستظهر بعد ربط قاعدة البيانات.</div></div>`;
  }
  else {
    c.innerHTML = `<div class="form-card"><h3>إعدادات النظام</h3><form id="settingsForm" class="fields">
      <div class="field span2"><label>اسم الشركة *</label><input name="company_name" required maxlength="150" value="${escapeItemHtml(settings.company_name||'دخون المراد')}"></div>
      <div class="field"><label>رقم التواصل</label><input name="support_phone" maxlength="30" value="${escapeItemHtml(settings.support_phone||'')}"></div>
      <div class="field"><label>البريد الإلكتروني</label><input name="support_email" type="email" maxlength="254" value="${escapeItemHtml(settings.support_email||'')}"></div>
      <div class="field span2"><label>عنوان المرسل</label><textarea name="sender_address" maxlength="500">${escapeItemHtml(settings.sender_address||'')}</textarea></div>
      <div class="span2 actions"><button type="submit" class="btn primary">حفظ الإعدادات</button><button class="btn secondary" type="button" onclick="render('carriers')">إدارة شركات الشحن</button><button class="btn secondary" type="button" onclick="render('branches')">إدارة الفروع</button></div>
      </form></div>`;
    document.getElementById('settingsForm').onsubmit=async e=>{e.preventDefault();await mutate('save_settings',Object.fromEntries(new FormData(e.target)),'settings');};
  }
}
function roleLabel(role){return {admin:'مدير عام',branch_manager:'مدير فرع',shipping_staff:'موظف شحن',warehouse:'مسؤول مستودع',courier:'مندوب'}[role]||role||'—';}
function editBranch(id){editingBranchId=id;render('branches');}
function cancelEditBranch(){editingBranchId=null;render('branches');}
async function deleteBranch(id){if(!confirm(tr('حذف هذا الفرع؟')))return;editingBranchId=null;await mutate('delete_branch',{id:String(id)},'branches');}
function editUser(id){editingUserId=id;render('users');}
function cancelEditUser(){editingUserId=null;render('users');}
async function toggleUser(id){const u=users.find(x=>String(x.id)===String(id));if(!u)return;await mutate('save_user',{id:String(u.id),name:u.name||u.email,email:u.email,role:u.role,enabled:!u.enabled},'users');}
async function deleteUser(id){if(!confirm(tr('حذف هذا المستخدم؟ لن يقدر يسجل دخول بعدها.')))return;editingUserId=null;await mutate('delete_user',{id:String(id)},'users');}
translatePage();
function addCarrier(){editingCarrierCode='__new';render('carriers');document.getElementById('carrierForm')?.scrollIntoView({behavior:'smooth',block:'start'});}
function openCarrier(i){editingCarrierCode=carriers[i]?.code||null;render('carriers');document.getElementById('carrierForm')?.scrollIntoView({behavior:'smooth',block:'start'});}
function closeCarrier(){editingCarrierCode=null;render('carriers');}

function shipmentFor(orderId,code){return shipments.find(x=>x.order_id===orderId&&x.carrier_code===(code||'imile'));}
function isImileOrder(o){return /imile|ايميل|آي\s*ميل/i.test(String(o.carrier||''))||carriers.some(c=>c.code==='imile'&&c.name===o.carrier);}
async function testImile(btn){
  if(btn){btn.disabled=true;btn.dataset.label=btn.textContent;btn.textContent='جارٍ اختبار الربط…';}
  try{
    const data=await api('test_imile',{});
    toast(data.message||(data.ok?'نجح اختبار ربط iMile':'فشل اختبار ربط iMile'));
    await refreshData();render('carriers');
  }catch(e){toast(e.message);if(btn){btn.disabled=false;btn.textContent=btn.dataset.label||'اختبار الربط';}}
}
async function issueImile(id){
  const o=orders.find(x=>x.id===id);if(!o)return;
  if(!confirm('إصدار بوليصة iMile رسمية لهذا الطلب؟ قد تُحتسب رسوم شحن على حساب الشركة.'))return;
  try{
    const data=await api('issue_imile',{order:o,confirm:true});
    toast((data.message||'صدرت بوليصة iMile')+' — رقم التتبع: '+(data.tracking_number||'—'));
    await refreshData();render(currentPage);
  }catch(e){toast(e.message);}
}
async function downloadImileLabel(id){
  try{
    const data=await api('imile_label',{order_id:id});
    const bytes=Uint8Array.from(atob(data.pdf_base64),c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const a=document.createElement('a');a.href=url;a.download='imile-'+(data.tracking_number||id)+'.pdf';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),4000);
  }catch(e){toast(e.message);}
}
function isOtoOrder(o){return /\boto\b|أوتو|اوتو/i.test(String(o.carrier||''))||carriers.some(c=>c.code==='oto'&&c.name===o.carrier);}
async function testOto(btn){
  if(btn){btn.disabled=true;btn.dataset.label=btn.textContent;btn.textContent='جارٍ اختبار الربط…';}
  try{
    const data=await api('test_oto',{});
    toast(data.message||(data.ok?'نجح اختبار ربط OTO':'فشل اختبار ربط OTO'));
    await refreshData();render('carriers');
  }catch(e){toast(e.message);if(btn){btn.disabled=false;btn.textContent=btn.dataset.label||'اختبار الربط';}}
}
async function issueOto(id){
  const o=orders.find(x=>x.id===id);if(!o)return;
  if(!confirm('إصدار بوليصة OTO رسمية لهذا الطلب؟ قد تُحتسب رسوم شحن على حساب الشركة.'))return;
  try{
    const data=await api('issue_oto',{order:o,confirm:true});
    toast((data.message||'صدرت بوليصة OTO')+' — رقم التتبع: '+(data.tracking_number||'—'));
    await refreshData();render(currentPage);
  }catch(e){toast(e.message);}
}
async function downloadOtoLabel(id){
  try{
    const data=await api('oto_label',{order_id:id});
    if(data.pdf_base64){
      const bytes=Uint8Array.from(atob(data.pdf_base64),c=>c.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const a=document.createElement('a');a.href=url;a.download='oto-'+(data.tracking_number||id)+'.pdf';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
    }else if(data.label_url){window.open(data.label_url,'_blank','noopener');}
    else toast('لا توجد بوليصة OTO محفوظة لهذا الطلب');
  }catch(e){toast(e.message);}
}
function otoCell(o){
  const sh=shipmentFor(o.id,'oto');
  if(sh&&sh.state==='created')return `<div style="margin-top:4px"><small>رقم تتبع OTO: <b dir="ltr">${escapeItemHtml(sh.tracking_number||'—')}</b></small><br>${sh.tracking_url?`<a class="btn secondary" style="padding:4px 8px;font-size:12px" target="_blank" rel="noopener" href="${escapeItemHtml(sh.tracking_url)}">تتبع OTO</a> `:''}<button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="downloadOtoLabel('${escapeItemHtml(o.id)}')">بوليصة OTO PDF</button></div>`;
  if(sh&&(sh.state==='reserved'||sh.state==='unknown'))return `<div style="margin-top:4px"><small style="color:#b45309">إصدار OTO غير مؤكد؛ تحقق من بوابة OTO قبل إعادة الإصدار</small></div>`;
  if(isOtoOrder(o))return ` <button type="button" class="btn primary" style="padding:4px 8px;font-size:12px" onclick="issueOto('${escapeItemHtml(o.id)}')">إصدار بوليصة OTO</button>`;
  return '';
}
function imileCell(o){
  const sh=shipmentFor(o.id);
  if(sh&&sh.state==='created')return `<div style="margin-top:4px"><small>رقم التتبع: <b dir="ltr">${escapeItemHtml(sh.tracking_number||'—')}</b></small><br><a class="btn secondary" style="padding:4px 8px;font-size:12px" target="_blank" rel="noopener" href="${escapeItemHtml(sh.tracking_url||'https://www.imile.com/SA-en/track')}">تتبع iMile</a> <button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="downloadImileLabel('${escapeItemHtml(o.id)}')">بوليصة iMile PDF</button></div>`;
  if(sh&&(sh.state==='reserved'||sh.state==='unknown'))return `<div style="margin-top:4px"><small style="color:#b45309">إصدار iMile غير مؤكد؛ تحقق من بوابة iMile قبل إعادة الإصدار</small></div>`;
  if(isImileOrder(o))return ` <button type="button" class="btn primary" style="padding:4px 8px;font-size:12px" onclick="issueImile('${escapeItemHtml(o.id)}')">إصدار بوليصة iMile</button>`;
  return '';
}
function ordersTable(list){
  return `<div class="table-wrap"><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الجوال</th><th>المدينة</th><th>الحي</th><th>الشارع</th><th>الأصناف</th><th>قيمة الطلب (ر.س)</th><th>شركة الشحن</th><th>مندوبنا</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${list.map(o=>`<tr><td>${escapeItemHtml(o.id)}</td><td>${escapeItemHtml(o.customer)}</td><td>${escapeItemHtml(o.phone)}</td><td>${escapeItemHtml(o.city||'—')}</td><td>${escapeItemHtml(o.district||'—')}</td><td>${escapeItemHtml(o.street||'—')}</td><td>${orderItemsHtml(o)}</td><td>${o.value!=null&&o.value!==''?money(o.value):'—'}</td><td>${escapeItemHtml(o.carrier||'—')}</td><td>${orderCourierSelect(o)}</td><td><span class="status ${o.status==='تم تسليمه'?'green':o.status==='تم رفضه'?'':'blue'}" ${o.status==='تم رفضه'?'style="background:#fdecec;color:#b91c1c"':''}>${escapeItemHtml(o.status)}</span></td><td style="white-space:nowrap"><button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" ${carrierWaybillIssued(o)?'disabled title="لا يمكن تعديل الطلب بعد إصدار بوليصة شركة الشحن"':''} onclick="editOrder(${orders.indexOf(o)})">تعديل الطلب</button> <button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="repeatOrder(${orders.indexOf(o)})">تكرار الطلب</button> <button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="printWaybill('${escapeItemHtml(o.id)}')">PDF 10×15</button> <button type="button" class="btn secondary" onclick="downloadLocalWaybill('${escapeItemHtml(o.id)}','a4')">PDF A4</button> <button type="button" class="btn primary" style="padding:4px 8px;font-size:12px;background:#25D366;border-color:#25D366;color:#fff" onclick="copyWaybillLink('${escapeItemHtml(o.id)}')">رابط البوليصة</button> <button type="button" class="btn primary" style="padding:4px 8px;font-size:12px;background:#25D366;border-color:#25D366;color:#fff" onclick="sendWhatsApp('${escapeItemHtml(o.id)}')">واتساب</button>${imileCell(o)}${otoCell(o)}</td></tr>`).join('')}</tbody></table></div>`;
}
