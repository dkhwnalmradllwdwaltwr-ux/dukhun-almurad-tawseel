const titles={
  dashboard:"لوحة التحكم",
  "new-orders":"الطلبات الجديدة",
  orders:"جميع الطلبات",
  create:"إنشاء طلب شحن",
  couriers:"المناديب",
  carriers:"شركات الشحن والربط",
  branches:"الفروع والمستودعات",
  reports:"التقارير",
  users:"المستخدمون والصلاحيات",
  settings:"الإعدادات"
};

let orders = JSON.parse(localStorage.getItem('dm_orders')||'[]');
let couriers = JSON.parse(localStorage.getItem('dm_couriers')||'[]');
let carrierConfigs = JSON.parse(localStorage.getItem('dm_carrier_configs')||'{}');
let editingCourierId = null;

function saveOrders(){ localStorage.setItem('dm_orders', JSON.stringify(orders)); }
function saveCouriers(){ localStorage.setItem('dm_couriers', JSON.stringify(couriers)); }
function saveCarrierConfigs(){ localStorage.setItem('dm_carrier_configs', JSON.stringify(carrierConfigs)); }

function normalizePhone(p){
  let d = String(p||'').replace(/\D/g,'');
  if(d.startsWith('05')) return '966'+d.slice(1);
  if(d.startsWith('5') && d.length===9) return '966'+d;
  if(d.startsWith('00')) return d.slice(2);
  return d;
}

function login(){
  if(document.getElementById('username').value==='admin' && document.getElementById('password').value==='demo123'){
    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    render('dashboard');
  } else {
    alert('بيانات الدخول التجريبية غير صحيحة');
  }
}

function logout(){
  document.getElementById('app').classList.add('hidden');
  document.getElementById('login').classList.remove('hidden');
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
  let txt = `*طلب توصيل جديد - دخون المراد*\nرقم الطلب: ${o.id}\nالعميل: ${o.customer}\nالجوال: ${o.phone}\nالمدينة: ${o.city||'—'}\nالحي: ${o.district||'—'}\nالشارع: ${o.street||'—'}\nالعنوان/الرابط: ${o.address||'—'}\nالفرع: ${o.branch}\nعدد القطع: ${o.pieces}\nملاحظات: ${o.notes||'لا توجد'}`;
  let url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
  window.open(url,'_blank');
}

function printWaybill(id){
  let o = orders.find(x=>x.id===id);
  if(!o) return;
  let w = window.open('','_blank','width=450,height=680');
  w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>بوليصة ${o.id}</title>
  <style>body{font-family:Tahoma,Arial,sans-serif;padding:20px;color:#111}
  .box{border:2px solid #000;border-radius:10px;padding:18px;max-width:400px;margin:auto}
  .head{text-align:center;border-bottom:2px dashed #000;padding-bottom:12px;margin-bottom:12px}
  .head img{height:55px;margin-bottom:6px}
  .row{display:flex;justify-content:space-between;margin:8px 0;font-size:14px;border-bottom:1px solid #eee;padding-bottom:4px;gap:8px}
  .row b{color:#333;white-space:nowrap}
  .notes{background:#f9f9f9;padding:8px;border-radius:6px;margin-top:10px;font-size:13px}
  @media print{.no-print{display:none}}</style></head><body>
  <div class="box"><div class="head"><img src="dukhoun-logo.png" alt="دخون المراد"><div><strong>بوليصة توصيل - دخون المراد</strong></div><div>رقم الطلب: <b>${o.id}</b></div></div>
  <div class="row"><b>العميل:</b><span>${o.customer}</span></div>
  <div class="row"><b>الجوال:</b><span dir="ltr">${o.phone}</span></div>
  <div class="row"><b>المدينة:</b><span>${o.city||'—'}</span></div>
  <div class="row"><b>الحي:</b><span>${o.district||'—'}</span></div>
  <div class="row"><b>الشارع:</b><span>${o.street||'—'}</span></div>
  <div class="row"><b>العنوان/الموقع:</b><span>${o.address||'—'}</span></div>
  <div class="row"><b>فرع الاستلام:</b><span>${o.branch}</span></div>
  <div class="row"><b>طريقة التوصيل:</b><span>${o.carrier}</span></div>
  <div class="row"><b>المندوب:</b><span>${o.courierName||'—'}</span></div>
  <div class="row"><b>عدد القطع:</b><span>${o.pieces}</span></div>
  <div class="notes"><b>ملاحظات:</b> ${o.notes||'لا توجد ملاحظات'}</div>
  <div class="no-print" style="text-align:center;margin-top:16px"><button onclick="window.print()" style="padding:10px 24px;font-size:15px;cursor:pointer">🖨️ طباعة / حفظ PDF</button></div>
  </div></body></html>`);
  w.document.close();
}

function editCourier(id){ editingCourierId=id; render('couriers'); }
function cancelEditCourier(){ editingCourierId=null; render('couriers'); }
function deleteCourier(id){
  if(!confirm('هل أنت متأكد من حذف هذا المندوب؟')) return;
  couriers = couriers.filter(c=>c.id!==id);
  saveCouriers();
  if(editingCourierId===id) editingCourierId=null;
  toast('تم حذف المندوب');
  render('couriers');
}

function render(page){
  document.getElementById('page-title').textContent = titles[page];
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  let c = document.getElementById('content');

  if(page==='dashboard'){
    c.innerHTML = `<div class="welcome"><div><div class="gold">أهلاً بك في توصيل دخون المراد</div><h3>إدارة عملياتك اللوجستية من مكان واحد</h3><p>تابع الطلبات والفروع والمناديب وشركات الشحن.</p></div><div class="gold">لوحة المدير العام</div></div><div class="grid">${[['الطلبات الجديدة',orders.filter(x=>x.status==='جديد').length,'✚'],['قيد التوصيل',orders.filter(x=>x.status==='قيد التوصيل').length,'⇢'],['المناديب المسجلون',couriers.length,'✓'],['الفروع النشطة','—','⌖']].map(x=>`<div class="stat"><span class="stat-icon">${x[2]}</span><div class="label">${x[0]}</div><strong>${x[1]}</strong><small>ملخص تشغيلي</small></div>`).join('')}</div><div class="panel"><div class="panel-head"><h3>آخر الطلبات</h3><button class="btn secondary" onclick="render('create')">إنشاء طلب جديد</button></div>${orders.length?ordersTable(orders):'<div class="empty">لا توجد طلبات بعد. ابدأ بإنشاء أول طلب شحن.</div>'}</div>`;
  }
  else if(page==='create'){
    let courierOptions = couriers.map(cr=>`<option value="${cr.id}">${cr.name} (${cr.phone})${cr.area?' - '+cr.area:''}</option>`).join('');
    c.innerHTML = `<div class="form-card"><h3>إنشاء طلب شحن جديد</h3><p class="muted">قم بتعبئة بيانات المستلم ومواصفات الشحنة لإصدار الطلب.</p><form id="orderForm" style="display:flex;flex-direction:column;gap:20px;">
    
    <div style="background:#fdfdfd;padding:16px;border:1px solid #e2e8f0;border-radius:8px;">
      <h4 style="margin:0 0 12px 0;padding-bottom:8px;border-bottom:1px solid #e2e8f0;color:#c0a062;">الخطوة 1: بيانات المستلم</h4>
      <div class="fields">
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
        <div class="field"><label>رقم الطلب (تلقائي)</label><input name="orderNum" readonly value="DM-${String(Date.now()).slice(-6)}"></div>
        <div class="field"><label>قيمة الطلب (ر.س)</label><input name="value" type="number" step="0.01" value="0.00"></div>
        <div class="field"><label>طريقة الدفع</label><select name="payMethod"><option>دفع إلكتروني</option><option>الدفع عند الاستلام</option></select></div>
        <div class="field"><label>اسم الصنف</label><input name="item" placeholder="اسم المنتج"></div>
        <div class="field"><label>الكمية</label><input name="qty" type="number" min="1" value="1"></div>
        <div class="field span2"><label>ملاحظات الشحنة</label><textarea name="notes" placeholder="تعليمات إضافية للتوصيل"></textarea></div>
      </div>
    </div>

    <div style="background:#fdfdfd;padding:16px;border:1px solid #e2e8f0;border-radius:8px;">
      <h4 style="margin:0 0 12px 0;padding-bottom:8px;border-bottom:1px solid #e2e8f0;color:#c0a062;">الخطوة 3: الطرود والوجهة</h4>
      <div class="fields">
        <div class="field"><label>فرع الاستلام</label><select name="branch"><option>الفرع الرئيسي - الرياض</option><option>فرع جدة</option><option>فرع الدمام</option></select></div>
        <div class="field"><label>طريقة التوصيل</label><select name="carrier"><option>مندوب دخون المراد</option><option>iMile</option><option>OTO</option><option>Treek</option></select></div>
        <div class="field span2"><label>اختيار المندوب (لتوجيه طلب الواتساب)</label><select name="courierId"><option value="">-- بدون تحديد مندوب --</option>${courierOptions}</select></div>
        <div class="field"><label>الطول (سم) - اختياري</label><input name="length" type="number" min="0" placeholder="مثال: 20"></div>
        <div class="field"><label>العرض (سم) - اختياري</label><input name="width" type="number" min="0" placeholder="مثال: 20"></div>
        <div class="field"><label>الارتفاع (سم) - اختياري</label><input name="height" type="number" min="0" placeholder="مثال: 15"></div>
        <div class="field"><label>الوزن (كجم)</label><input name="weight" type="number" step="0.1" value="1.0"></div>
      </div>
    </div>

    <div class="fields span2 actions"><button class="btn primary">حفظ الطلب</button><button type="button" class="btn secondary" onclick="render('dashboard')">إلغاء</button></div>
    
    </form></div>`;
    document.getElementById('orderForm').onsubmit = e => {
      e.preventDefault();
      let d = Object.fromEntries(new FormData(e.target));
      let selected = couriers.find(cr=>cr.id===d.courierId);
      orders.unshift({
        id: d.orderNum,
        ...d,
        pieces: d.qty,
        courierName: selected ? selected.name : '',
        courierPhone: selected ? selected.phone : '',
        status: 'جديد'
      });
      saveOrders();
      toast('تم حفظ الطلب بنجاح');
      render('dashboard');
    };
  }
  else if(page==='orders'||page==='new-orders'){
    let list = page==='new-orders'?orders.filter(x=>x.status==='جديد'):orders;
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>${titles[page]}</h3><button class="btn primary" onclick="render('create')">＋ إنشاء طلب</button></div>${list.length?ordersTable(list):'<div class="empty">لا توجد طلبات للعرض حالياً.</div>'}</div>`;
  }
  else if(page==='couriers'){
    let ed = editingCourierId ? couriers.find(x=>x.id===editingCourierId) : null;
    c.innerHTML = `<div class="form-card" style="margin-bottom:18px"><h3>${ed?'تعديل بيانات المندوب':'إضافة مندوب جديد'}</h3><form id="courierForm" class="fields"><div class="field"><label>اسم المندوب *</label><input name="name" required value="${ed?ed.name:''}" placeholder="مثال: أحمد محمد"></div><div class="field"><label>رقم الجوال (واتساب) *</label><input name="phone" required value="${ed?ed.phone:''}" placeholder="05xxxxxxxx"></div><div class="field span2"><label>المنطقة / التغطية</label><input name="area" value="${ed?(ed.area||''):''}" placeholder="مثال: جنوب وغرب الرياض"></div><div class="span2 actions"><button class="btn primary">${ed?'حفظ التعديل':'＋ إضافة المندوب'}</button>${ed?'<button type="button" class="btn secondary" onclick="cancelEditCourier()">إلغاء التعديل</button>':''}</div></form></div>
    <div class="panel"><div class="panel-head"><h3>قائمة المناديب (${couriers.length})</h3></div>${couriers.length?`<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>الجوال</th><th>المنطقة</th><th>إجراءات</th></tr></thead><tbody>${couriers.map(cr=>`<tr><td>${cr.name}</td><td dir="ltr">${cr.phone}</td><td>${cr.area||'—'}</td><td style="white-space:nowrap"><button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="editCourier('${cr.id}')">تعديل</button> <button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px;color:#b91c1c" onclick="deleteCourier('${cr.id}')">حذف</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">لا يوجد مناديب مسجلون بعد. أضف أول مندوب من النموذج أعلاه.</div>'}</div>`;
    document.getElementById('courierForm').onsubmit = e => {
      e.preventDefault();
      let d = Object.fromEntries(new FormData(e.target));
      if(ed){
        couriers = couriers.map(cr=>cr.id===ed.id?{...cr,...d}:cr);
        editingCourierId = null;
        toast('تم تحديث بيانات المندوب');
      } else {
        couriers.unshift({id:'CR-'+String(Date.now()).slice(-6),...d});
        toast('تمت إضافة المندوب بنجاح');
      }
      saveCouriers();
      render('couriers');
    };
  }
  else if(page==='carriers'){
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>بوابة شركات الشحن وإعدادات الـ API</h3><span class="muted">قم بإدخال بيانات الربط لكل مزود</span></div>
    ${['iMile','OTO','Treek'].map(carrier => {
      let cfg = carrierConfigs[carrier]||{};
      return `<form onsubmit="saveCarrierSettings(this,'${carrier}'); return false;" style="background:#fff;border:1px solid #ddd;padding:16px;border-radius:8px;margin-bottom:12px">
        <h4 style="margin-top:0">${carrier}</h4>
        <div class="fields">
          <div class="field"><label>رابط الـ API (Endpoint)</label><input name="endpoint" value="${cfg.endpoint||''}" placeholder="https://api...com"></div>
          <div class="field"><label>المفتاح السري (API Key)</label><input type="password" name="apiKey" value="${cfg.apiKey||''}" placeholder="*******"></div>
          <div class="field"><label>رقم العميل / الحساب (Client ID)</label><input name="clientId" value="${cfg.clientId||''}"></div>
        </div>
        <button type="submit" class="btn primary" style="margin-top:10px">حفظ بيانات الربط لـ ${carrier}</button>
      </form>`;
    }).join('')}
    </div>`;
  }
  else if(page==='branches'){
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>الفروع والمستودعات</h3><button class="btn primary" onclick="toast('سيتم تفعيل إضافة الفروع عند ربط قاعدة البيانات')">＋ إضافة فرع</button></div><div class="branch-list">${[['الفرع الرئيسي - الرياض','فرع رئيسي'],['فرع جدة','فرع'],['فرع الدمام','فرع'],['مستودع الرياض','مستودع']].map(x=>`<div class="branch"><b>${x[0]}</b><p>${x[1]} · مثال توضيحي للهيكل</p><span class="status green">ضمن الهيكل المقترح</span></div>`).join('')}</div></div>`;
  }
  else if(page==='users'){
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>المستخدمون والصلاحيات</h3><button class="btn primary" onclick="toast('إضافة المستخدمين ستفعل بعد بناء نظام الحسابات')">＋ إضافة مستخدم</button></div><div class="empty">الأدوار المقترحة: مدير عام، مدير فرع، موظف شحن، مسؤول مستودع، مندوب.</div></div>`;
  }
  else if(page==='reports'){
    c.innerHTML = `<div class="panel"><h3>التقارير والإحصائيات</h3><div class="empty">تقارير الطلبات والتسليم وأداء الفروع والمناديب ستظهر بعد ربط قاعدة البيانات.</div></div>`;
  }
  else {
    c.innerHTML = `<div class="panel"><h3>إعدادات النظام</h3><p class="muted">تخصيص الهوية واللغة والربط.</p></div>`;
  }
}

function saveCarrierSettings(form, carrier){
  let d = Object.fromEntries(new FormData(form));
  carrierConfigs[carrier] = d;
  saveCarrierConfigs();
  toast('تم حفظ إعدادات الـ API لـ ' + carrier);
}

function ordersTable(list){
  return `<div class="table-wrap"><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الجوال</th><th>المدينة</th><th>الحي</th><th>الشارع</th><th>المندوب</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${list.map(o=>`<tr><td>${o.id}</td><td>${o.customer}</td><td>${o.phone}</td><td>${o.city||'—'}</td><td>${o.district||'—'}</td><td>${o.street||'—'}</td><td>${o.courierName||o.carrier}</td><td><span class="status blue">${o.status}</span></td><td style="white-space:nowrap"><button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="printWaybill('${o.id}')">🖨️ بوليصة</button> <button type="button" class="btn primary" style="padding:4px 8px;font-size:12px;background:#25D366;border-color:#25D366;color:#fff" onclick="sendWhatsApp('${o.id}')">واتساب</button></td></tr>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
v class="field"><label>الوزن (كجم)</label><input name="weight" type="number" step="0.1" value="1.0"></div>
      </div>
    </div>

    <div class="fields span2 actions"><button class="btn primary">حفظ الطلب</button><button type="button" class="btn secondary" onclick="render('dashboard')">إلغاء</button></div>
    
    </form></div>`;
    document.getElementById('orderForm').onsubmit = e => {
      e.preventDefault();
      let d = Object.fromEntries(new FormData(e.target));
      let selected = couriers.find(cr=>cr.id===d.courierId);
      orders.unshift({
        id: d.orderNum,
        ...d,
        pieces: d.qty,
        courierName: selected ? selected.name : '',
        courierPhone: selected ? selected.phone : '',
        status: 'جديد'
      });
      saveOrders();
      toast('تم حفظ الطلب بنجاح');
      render('dashboard');
    };
  }
  else if(page==='orders'||page==='new-orders'){
    let list = page==='new-orders'?orders.filter(x=>x.status==='جديد'):orders;
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>${titles[page]}</h3><button class="btn primary" onclick="render('create')">＋ إنشاء طلب</button></div>${list.length?ordersTable(list):'<div class="empty">لا توجد طلبات للعرض حالياً.</div>'}</div>`;
  }
  else if(page==='couriers'){
    let ed = editingCourierId ? couriers.find(x=>x.id===editingCourierId) : null;
    c.innerHTML = `<div class="form-card" style="margin-bottom:18px"><h3>${ed?'تعديل بيانات المندوب':'إضافة مندوب جديد'}</h3><form id="courierForm" class="fields"><div class="field"><label>اسم المندوب *</label><input name="name" required value="${ed?ed.name:''}" placeholder="مثال: أحمد محمد"></div><div class="field"><label>رقم الجوال (واتساب) *</label><input name="phone" required value="${ed?ed.phone:''}" placeholder="05xxxxxxxx"></div><div class="field span2"><label>المنطقة / التغطية</label><input name="area" value="${ed?(ed.area||''):''}" placeholder="مثال: جنوب وغرب الرياض"></div><div class="span2 actions"><button class="btn primary">${ed?'حفظ التعديل':'＋ إضافة المندوب'}</button>${ed?'<button type="button" class="btn secondary" onclick="cancelEditCourier()">إلغاء التعديل</button>':''}</div></form></div>
    <div class="panel"><div class="panel-head"><h3>قائمة المناديب (${couriers.length})</h3></div>${couriers.length?`<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>الجوال</th><th>المنطقة</th><th>إجراءات</th></tr></thead><tbody>${couriers.map(cr=>`<tr><td>${cr.name}</td><td dir="ltr">${cr.phone}</td><td>${cr.area||'—'}</td><td style="white-space:nowrap"><button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="editCourier('${cr.id}')">تعديل</button> <button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px;color:#b91c1c" onclick="deleteCourier('${cr.id}')">حذف</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">لا يوجد مناديب مسجلون بعد. أضف أول مندوب من النموذج أعلاه.</div>'}</div>`;
    document.getElementById('courierForm').onsubmit = e => {
      e.preventDefault();
      let d = Object.fromEntries(new FormData(e.target));
      if(ed){
        couriers = couriers.map(cr=>cr.id===ed.id?{...cr,...d}:cr);
        editingCourierId = null;
        toast('تم تحديث بيانات المندوب');
      } else {
        couriers.unshift({id:'CR-'+String(Date.now()).slice(-6),...d});
        toast('تمت إضافة المندوب بنجاح');
      }
      saveCouriers();
      render('couriers');
    };
  }
  else if(page==='carriers'){
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>بوابة شركات الشحن وإعدادات الـ API</h3><span class="muted">قم بإدخال بيانات الربط لكل مزود</span></div>
    ${['iMile','OTO','Treek'].map(carrier => {
      let cfg = carrierConfigs[carrier]||{};
      return `<form onsubmit="saveCarrierSettings(this,'${carrier}'); return false;" style="background:#fff;border:1px solid #ddd;padding:16px;border-radius:8px;margin-bottom:12px">
        <h4 style="margin-top:0">${carrier}</h4>
        <div class="fields">
          <div class="field"><label>رابط الـ API (Endpoint)</label><input name="endpoint" value="${cfg.endpoint||''}" placeholder="https://api...com"></div>
          <div class="field"><label>المفتاح السري (API Key)</label><input type="password" name="apiKey" value="${cfg.apiKey||''}" placeholder="*******"></div>
          <div class="field"><label>رقم العميل / الحساب (Client ID)</label><input name="clientId" value="${cfg.clientId||''}"></div>
        </div>
        <button type="submit" class="btn primary" style="margin-top:10px">حفظ بيانات الربط لـ ${carrier}</button>
      </form>`;
    }).join('')}
    </div>`;
  }
  else if(page==='branches'){
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>الفروع والمستودعات</h3><button class="btn primary" onclick="toast('سيتم تفعيل إضافة الفروع عند ربط قاعدة البيانات')">＋ إضافة فرع</button></div><div class="branch-list">${[['الفرع الرئيسي - الرياض','فرع رئيسي'],['فرع جدة','فرع'],['فرع الدمام','فرع'],['مستودع الرياض','مستودع']].map(x=>`<div class="branch"><b>${x[0]}</b><p>${x[1]} · مثال توضيحي للهيكل</p><span class="status green">ضمن الهيكل المقترح</span></div>`).join('')}</div></div>`;
  }
  else if(page==='users'){
    c.innerHTML = `<div class="panel"><div class="panel-head"><h3>المستخدمون والصلاحيات</h3><button class="btn primary" onclick="toast('إضافة المستخدمين ستفعل بعد بناء نظام الحسابات')">＋ إضافة مستخدم</button></div><div class="empty">الأدوار المقترحة: مدير عام، مدير فرع، موظف شحن، مسؤول مستودع، مندوب.</div></div>`;
  }
  else if(page==='reports'){
    c.innerHTML = `<div class="panel"><h3>التقارير والإحصائيات</h3><div class="empty">تقارير الطلبات والتسليم وأداء الفروع والمناديب ستظهر بعد ربط قاعدة البيانات.</div></div>`;
  }
  else {
    c.innerHTML = `<div class="panel"><h3>إعدادات النظام</h3><p class="muted">تخصيص الهوية واللغة والربط.</p></div>`;
  }
}

function saveCarrierSettings(form, carrier){
  let d = Object.fromEntries(new FormData(form));
  carrierConfigs[carrier] = d;
  saveCarrierConfigs();
  toast('تم حفظ إعدادات الـ API لـ ' + carrier);
}

function ordersTable(list){
  return `<div class="table-wrap"><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الجوال</th><th>المدينة</th><th>الحي</th><th>الشارع</th><th>المندوب</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${list.map(o=>`<tr><td>${o.id}</td><td>${o.customer}</td><td>${o.phone}</td><td>${o.city||'—'}</td><td>${o.district||'—'}</td><td>${o.street||'—'}</td><td>${o.courierName||o.carrier}</td><td><span class="status blue">${o.status}</span></td><td style="white-space:nowrap"><button type="button" class="btn secondary" style="padding:4px 8px;font-size:12px" onclick="printWaybill('${o.id}')">🖨️ بوليصة</button> <button type="button" class="btn primary" style="padding:4px 8px;font-size:12px;background:#25D366;border-color:#25D366;color:#fff" onclick="sendWhatsApp('${o.id}')">واتساب</button></td></tr>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
