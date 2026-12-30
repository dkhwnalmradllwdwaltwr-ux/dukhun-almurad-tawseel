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

let orders=[], couriers=[], branches=[], carriers=[], settings={}, editingCourierId=null, editingCarrierCode=null;
async function api(action,payload={}){
  const response=await fetch('/api/delivery',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action,payload})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'تعذر الاتصال بالخادم');
  return data;
}
function applySnapshot(data){orders=data.orders||[];couriers=data.couriers||[];branches=data.branches||[];carriers=data.carriers||[];settings=data.settings||{};}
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
  let d = String(p||'').replace(/\D/g,'');
  if(d.startsWith('05')) return '966'+d.slice(1);
  if(d.startsWith('5') && d.length===9) return '966'+d;
  if(d.startsWith('00')) return d.slice(2);
  return d;
}

async function login(){
  const btn=document.querySelector('#login button');btn.disabled=true;
  try{applySnapshot(await api('login',{email:document.getElementById('username').value,password:document.getElementById('password').value}));
    document.getElementById('password').value='';
    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');render('dashboard');
  }catch(e){alert(e.message);}finally{btn.disabled=false;}
}
async function logout(){
  try{await api('logout');}catch(e){alert('تعذر إنهاء جلسة الخادم. حاول مرة أخرى.');return;}
  orders=[];couriers=[];branches=[];carriers=[];
  document.getElementById('app').classList.add('hidden');document.getElementById('login').classList.remove('hidden');
}
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>render(b.dataset.page)));

function toast(msg){
  let t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  setTimeout(()=>t.style.display='none',2600);
}

function sendWhatsApp(id){
  let o = orders.find(x=>x.id===id);
  if(!o) return;
  let phone = o.courierPhone ? normalizePhone(o.courierPhone) : '';
  if(!phone && o.courierId){
    let c = couriers.find(x=>x.id===o.courierId);
    if(c) phone = normalizePhone(c.phone);
  }
  let txt = `*طلب توصيل جديد - دخون المراد*\nرقم الطلب: ${o.id}\nالعميل: ${o.customer}\nالجوال: ${o.phone}\nالمدينة: ${o.city||'—'}\nالحي: ${o.district||'—'}\nالشارع: ${o.street||'—'}\nالعنوان/الرابط: ${o.address||'—'}\nالفرع: ${o.branch}\nعدد القطع: ${o.pieces}\nالأصناف: ${orderItems(o).map(i=>i.name+' × '+i.quantity).join('، ')||'—'}\nملاحظات: ${o.notes||'لا توجد'}`;
  let url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
  window.open(url,'_blank');
}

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
  let id;
  do{id='DM-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase();}
  while(orders.some(o=>o.id===id));
  return id;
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
function prefillRepeatOrder(form,original){
  fillOrderFields(form,original,[...customerFields,'payMethod','branch','carrier','courierId','length','width','height','weight','notes']);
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
  document.getElementById('repeatNotice').textContent='تم نسخ بيانات الطلب '+original.id+'؛ راجع الأصناف وطريقة الدفع وقيمة الطلب ثم احفظ لإنشاء شحنة مستقلة.';
}
function render(page,repeatSource=null){
  document.getElementById('page-title').textContent = titles[page];
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  let c = document.getElementById('content');

  if(page==='dashboard'){
    c.innerHTML = `<div class="welcome"><div><div class="gold">أهلاً بك في توصيل دخون المراد</div><h3>إدارة عملياتك اللوجستية من مكان واحد</h3><p>تابع الطلبات والفروع والمناديب وشركات الشحن.</p></div><button class="btn secondary" type="button" onclick="render(\'settings\')">إعدادات المدير العام</button></div><div class="grid">${[['الطلبات الجديدة',orders.filter(x=>x.status==='جديد').length,'✚','new-orders'],['قيد التوصيل',orders.filter(x=>x.status==='قيد التوصيل').length,'⇢','in-transit'],['المناديب المسجلون',couriers.length,'✓','couriers'],['الفروع النشطة',branches.length,'⌖','branches']].map(x=>`<button type="button" class="stat" style="text-align:right;cursor:pointer;font:inherit;color:inherit" onclick="render(\'${x[3]}\')"><span class="stat-icon">${x[2]}</span><div class="label">${x[0]}</div><strong>${x[1]}</strong><small>عرض التفاصيل</small></button>`).join('')}</div><div class="panel"><div class="panel-head"><h3>آخر الطلبات</h3><button class="btn secondary" onclick="render('create')">إنشاء طلب جديد</button></div>${orders.length?ordersTable(orders):'<div class="empty">لا توجد طلبات بعد. ابدأ بإنشاء أول طلب شحن.</div>'}</div>`;
  }
  else if(page==='create'){
    let courierOptions = couriers.map(cr=>`<option value="${cr.id}">${escapeItemHtml(cr.name)} (${escapeItemHtml(cr.phone)})${cr.area?' - '+escapeItemHtml(cr.area):''}</option>`).join('');
    c.innerHTML = `<div class="form-card"><h3>إنشاء طلب شحن جديد</h3><p class="muted" id="repeatNotice">قم بتعبئة بيانات المستلم ومواصفات الشحنة لإصدار الطلب.</p><form id="orderForm" style="display:flex;flex-direction:column;gap:20px;">
    
    <div style="background:#fdfdfd;padding:16px;border:1px solid #e2e8f0;border-radius:8px;">
      <h4 style="margin:0 0 12px 0;padding-bottom:8px;border-bottom:1px solid #e2e8f0;color:#c0a062;">الخطوة 1: بيانات المستلم</h4>
      <div class="fields">
        <div class="field span2"><label>اختيار عميل سابق (اختياري)</label><select onchange="selectPreviousCustomer(this.value)"><option value="">عميل جديد / إدخال يدوي</option>${customerHistory().map((o,i)=>`<option value="${i}">${escapeItemHtml(o.customer||"عميل")} — ${escapeItemHtml(o.phone)}</option>`).join("")}</select><small class="muted">يتم حفظ بيانات العملاء تلقائياً من الطلبات السابقة.</small></div>
        <div class="field"><label>اسم العميل *</label><input name="customer" required></div>
        <div class="field"><label>رقم الجوال *</label><input name="phone" required placeholder="05xxxxxxxx"></div>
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
        <div class="field"><label>رقم الطلب (تلقائي)</label><input name="orderNum" readonly value="${newOrderNumber()}"></div>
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
        <div class="field span2"><label>اختيار المندوب (لتوجيه طلب الواتساب)</label><select name="courierId"><option value="">-- بدون تحديد مندوب --</option>${courierOptions}</select></div>
        <div class="field"><label>الطول (سم) - اختياري</label><input name="length" type="number" min="0" placeholder="مثال: 20"></div>
        <div class="field"><label>العرض (سم) - اختياري</label><input name="width" type="number" min="0" placeholder="مثال: 20"></div>
        <div class="field"><label>الارتفاع (سم) - اختياري</label><input name="height" type="number" min="0" placeholder="مثال: 15"></div>
        <div class="field"><label>الوزن (كجم)</label><input name="weight" type="number" min="0.1" required step="0.1" value="1.0"></div><div class="field"><label>عدد الطرود</label><input name="parcels" type="number" min="1" max="100" step="1" required value="1"></div>
      </div>
    </div>

    <div class="fields span2 actions"><button class="btn primary">حفظ الطلب</button><button type="button" class="btn secondary" onclick="render('dashboard')">إلغاء</button></div>
    
    </form></div>`;
    const orderForm=document.getElementById('orderForm');
    document.getElementById('itemRows').addEventListener('input',()=>updateItemTotals());
    orderForm.elements.value.addEventListener('input',e=>e.target.dataset.manual='1');
    updateItemTotals();
    if(repeatSource)prefillRepeatOrder(orderForm,repeatSource);
    orderForm.onsubmit = async e => {
      e.preventDefault();
      let d = Object.fromEntries(new FormData(e.target));
      const items=readItemRows();
      if(!validItems(items)){toast('راجع أسماء الأصناف والكميات والأسعار');return;}
      const totals=summarizeItems(items);
      let selected = couriers.find(cr=>cr.id===d.courierId);
      const order={
        ...d,
        id: orders.some(o=>o.id===d.orderNum)?newOrderNumber():d.orderNum,
        items,
        itemsSubtotal: totals.subtotal,
        pieces: totals.pieces,
        courierName: selected ? selected.name : '',
        courierPhone: selected ? selected.phone : '',
        status: 'جديد'
      };
      const btn=orderForm.querySelector('button.btn.primary');btn.disabled=true;
      try{await api('create_order',order);await refreshData();toast('تم حفظ الطلب في قاعدة البيانات');render('dashboard');}catch(e){toast(e.message);}finally{btn.disabled=false;}
    };
  }
  else if(page==='orders'||page==='new-orders'||page==='in-transit'){
    let list = page==='new-orders'?orders.filter(x=>x.status==='جديد'):page==='in-transit'?orders.filter(x=>x.status==='قيد التوصيل'):orders;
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
    const state=cr=>cr.code==='local'?'توصيل داخلي':cr.enabled?'متصل':(cr.has_api_key||cr.has_api_secret||cr.has_login_password?'بيانات محفوظة — بانتظار اختبار الربط':'غير مفعّل — يحتاج بيانات الربط');
    c.innerHTML=`<div class="panel"><div class="panel-head"><h3>شركات الشحن والربط</h3><button class="btn primary" type="button" onclick="addCarrier()">＋ إضافة شركة شحن</button></div>
      <div class="branch-list">${carriers.map((cr,i)=>`<div class="branch"><b>${escapeItemHtml(cr.name)}</b><p>${escapeItemHtml(cr.code)} · ${state(cr)}</p>${cr.code==='local'?'<small class="muted">بوليصة بشعار دخون المراد</small>':`<button class="btn secondary" type="button" onclick="openCarrier(${i})">إعدادات الربط / تعديل</button>`}</div>`).join('')}</div>
      ${(selected||isNew)?`<div class="form-card" style="margin-top:18px"><h3>${isNew?'إضافة شركة شحن جديدة':'إعدادات ربط '+escapeItemHtml(selected.name)}</h3><p class="muted">يمكن حفظ بيانات الشركة الآن. لا تُرسل طلبات للشركة قبل تطوير الموصل واختباره.</p>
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
      </form></div>`:''}</div>`;
    const form=document.getElementById('carrierForm');
    if(form)form.onsubmit=async e=>{
      e.preventDefault();const payload=Object.fromEntries(new FormData(form)),btn=form.querySelector('button[type=submit]');
      btn.disabled=true;
      try{await api(isNew?'create_carrier':'save_carrier',payload);form.elements.login_password.value='';form.elements.api_key.value='';form.elements.api_secret.value='';await refreshData();editingCarrierCode=payload.code;render('carriers');toast('تم حفظ بيانات الشركة — الربط الخارجي بانتظار الاختبار');}
      catch(e){toast(e.message);}finally{btn.disabled=false;}
    };
  }
  else if(page==='branches'){
    c.innerHTML=`<div class="panel"><div class="panel-head"><h3>الفروع والمستودعات</h3><button class="btn primary" onclick="addBranch()">＋ إضافة فرع</button></div><div class="branch-list">${branches.map(b=>`<div class="branch"><b>${escapeItemHtml(b.name)}</b><p>${escapeItemHtml(b.city)}</p></div>`).join('')}</div></div>`;
  }
  else if(page==='users'){
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>المستخدمون والصلاحيات</h3><button class="btn primary" onclick="toast('إضافة المستخدمين ستفعل بعد بناء نظام الحسابات')">＋ إضافة مستخدم</button></div><div class="empty">الأدوار المقترحة: مدير عام، مدير فرع، موظف شحن، مسؤول مستودع، مندوب.</div></div>`;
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
async function addBranch(){
  const name=prompt('اسم الفرع'),city=name?prompt('المدينة'):null;if(name&&city)await mutate('create_branch',{name,city},'branches');
}
function addCarrier(){editingCarrierCode='__new';render('carriers');document.getElementById('carrierForm')?.scrollIntoView({behavior:'smooth',block:'start'});}
function openCarrier(i){editingCarrierCode=carriers[i]?.code||null;render('carriers');document.getElementById('carrierForm')?.scrollIntoView({behavior:'smooth',block:'start'});}
function closeCarrier(){editingCarrierCode=null;render('carriers');}
function ordersTable(list){
  return `<div class="table-wrap"><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الجوال</th><th>المدينة</th><th>الحي</th><th>الشارع</th><th>الأصناف</th><th>قيمة الطلب (ر.س)</th><th>المندوب</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${list.map(o=>`<tr><td>${escapeItemHtml(o.id)}</td><td>${escapeItemHtml(o.customer)}</td><td>${escapeItemHtml(o.phone)}</td><td>${escapeItemHtml(o.city||'—')}</td><td>${escapeItemHtml(o.district||'—')}</td><td>${escapeItemHtml(o.street||'—')}</td><td>${orderItemsHtml(o)}</td><td>${o.value!=null&&o.value!==''?money(o.value):'—'}</td><td>${escapeItemHtml(o.courierName||o.carrier)}</td><td><span class="status blue">${escapeItemHtml(o.status)}</span></td><td style="white-space:nowrap"><button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="repeatOrder(${orders.indexOf(o)})">تكرار الطلب</button> <button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="printWaybill('${escapeItemHtml(o.id)}')">PDF 10×15</button> <button type="button" class="btn secondary" onclick="downloadLocalWaybill('${escapeItemHtml(o.id)}','a4')">PDF A4</button> <button type="button" class="btn primary" style="padding:4px 8px;font-size:12px;background:#25D366;border-color:#25D366;color:#fff" onclick="sendWhatsApp('${escapeItemHtml(o.id)}')">واتساب</button></td></tr>`).join('')}</tbody></table></div>`;
}
