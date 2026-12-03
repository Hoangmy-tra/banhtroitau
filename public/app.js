const $ = id => document.getElementById(id);
const money = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
const API_BASE = (window.APP_CONFIG?.apiBase || '').replace(/\/$/, '');
const statusNames = { new:'Mới', confirmed:'Đã xác nhận', shipping:'Đang giao', done:'Hoàn thành', cancelled:'Đã huỷ' };
let settings = {}, products = [], cart = {}, adminOrders = [], adminProducts = [], adminToken = sessionStorage.getItem('adminToken') || '', filter = 'all';

try { cart = JSON.parse(localStorage.getItem('btt-cart') || '{}') || {}; } catch (_) { cart = {}; }

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (adminToken) headers.Authorization = 'Bearer ' + adminToken;
  const res = await fetch(API_BASE + url, { ...options, headers, body: options.body && typeof options.body === 'object' && !(options.body instanceof FormData) ? JSON.stringify(options.body) : options.body });
  if (!res.ok) { let message = 'Có lỗi xảy ra.'; try { message = (await res.json()).error || message; } catch (_) {} throw new Error(message); }
  return res.status === 204 ? null : res.json();
}

function saveCart(){ localStorage.setItem('btt-cart', JSON.stringify(cart)); renderCartCount(); }
function renderCartCount(){ let count = Object.values(cart).reduce((n,q)=>n+Number(q||0),0); $('cartCount').textContent = count; }
function showPage(page){ ['shop','mine','admin'].forEach(p=>$(p+'Page').classList.toggle('hidden',p!==page)); if(page==='admin') syncAdmin(); }

async function loadPublic(){
  try{ [settings, products] = await Promise.all([api('/api/settings'),api('/api/products')]);
    $('shopName').textContent=settings.name; $('brandName').textContent=settings.name; $('footerName').textContent=settings.name; document.title=settings.name;
    $('footerPhone').textContent=settings.phone || 'Chưa cập nhật'; $('footerAddress').textContent=settings.address || 'Chưa cập nhật'; $('footerHours').textContent=settings.hours || 'Chưa cập nhật'; $('storyText').textContent=settings.story;
    $('announcement').textContent=settings.announcement||''; $('announcement').classList.toggle('hidden',!settings.announcement);

    const banner=$('storeBanner');
    if(settings.banner){banner.className='store-banner';banner.innerHTML='<img src="'+settings.banner+'" alt="Banner cửa hàng" style="width:100%;max-height:360px;object-fit:cover;border-radius:18px;margin:18px 0 0">'}else{banner.className='hidden';banner.innerHTML=''}

    const media=$('storyMedia');media.innerHTML='';media.className='story-media';media.removeAttribute('style');
    const videoUrl=settings.storyVideo||'';
    if(videoUrl){
      let embed='';
      const youtube=videoUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]+)/);
      const vimeo=videoUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/);
      if(youtube) embed='https://www.youtube.com/embed/'+youtube[1];
      else if(vimeo) embed='https://player.vimeo.com/video/'+vimeo[1];
      if(embed){media.innerHTML='<iframe src="'+embed+'" title="Video câu chuyện" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px"></iframe>'}
      else if(/\.(mp4|webm|ogg)(\?|$)/i.test(videoUrl)){media.innerHTML='<video src="'+videoUrl+'" controls style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px;background:#000"></video>'}
      else if(/^https?:\/\//i.test(videoUrl)){media.innerHTML='<iframe src="'+videoUrl+'" title="Video câu chuyện" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px"></iframe>'}
    }else if(settings.storyImage){media.innerHTML='<img src="'+settings.storyImage+'" alt="Câu chuyện làm bánh" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px">'}else{media.className='story-mark';media.innerHTML='🍡<span>Bánh ấm<br>và thơm bùi</span>'}
    renderProducts(); renderCart();
  }catch(e){ $('productGrid').innerHTML='<p class="loading">Không tải được dữ liệu cửa hàng.</p>'; }
}

function renderProducts(){
  $('productGrid').innerHTML = products.map(p=>`<article class="product-card"><div class="product-image">${p.image?`<img src="${p.image}" alt="${p.name}">`:p.emoji||'🍡'}</div><div class="product-info"><h3>${p.name}</h3><p>${p.description||''}</p><div class="price-row"><span class="price">${money(p.price)}</span><button class="primary" data-add="${p.id}">Thêm</button></div></div></article>`).join('') || '<p class="loading">Chưa có sản phẩm.</p>';
}

function getCartItems(){ return Object.entries(cart).map(([id,qty])=>{const p=products.find(x=>x.id===id);return p?{...p,qty:Number(qty)}:null}).filter(Boolean); }
function totals(){ const subtotal=getCartItems().reduce((n,p)=>n+p.price*p.qty,0); return {subtotal,shipping:0,total:subtotal}; }

function renderCart(){
  const items=getCartItems();
  if(!items.length){$('cartContent').innerHTML='<div class="cart-empty">Giỏ hàng đang trống 🍡</div>';renderCartCount();return}
  const t=totals();
  const shippingText=settings.shippingPolicy||'Freeship nội khu Vinhomes Smart City hoặc đơn từ 200.000đ. Giao nội thành 15.000–30.000đ, thanh toán sau.';
  const bankQr=settings.bankQr?'<div style="text-align:center;margin-top:12px"><b>Mã QR chuyển khoản</b><br><img src="'+settings.bankQr+'" alt="QR chuyển khoản" style="width:min(220px,80%);margin-top:8px;border-radius:12px;border:1px solid var(--line)"></div>':'';
  $('cartContent').innerHTML=`<div>${items.map(p=>`<div class="cart-item"><div><b>${p.name}</b><br><span class="price">${money(p.price)}</span></div><div class="qty"><button data-minus="${p.id}">−</button><b>${p.qty}</b><button data-plus="${p.id}">+</button></div></div>`).join('')}</div><div class="totals"><div class="total-row"><span>Tổng tiền sản phẩm</span><b>${money(t.subtotal)}</b></div><div class="total-row final"><span>Tổng thanh toán</span><b>${money(t.total)}</b></div><p class="error" style="font-size:13px">${shippingText}</p></div><form class="checkout" id="checkoutForm"><label>Họ tên</label><input id="orderName" autocomplete="name" required><label>Số điện thoại</label><input id="orderPhone" autocomplete="tel" required><label>Địa chỉ nhận hàng</label><textarea id="orderAddress" rows="2" required></textarea><label>Thời gian nhận (tuỳ chọn)</label><input id="orderTime" placeholder="VD: 18h hôm nay"><label>Thanh toán</label><select id="orderPayment"><option value="cod">Thanh toán khi nhận hàng (COD)</option><option value="bank">Chuyển khoản</option></select><div style="font-size:13px;margin-top:8px">${settings.bank||''}${bankQr}</div><label>Ghi chú</label><input id="orderNote"><p class="error" id="orderError"></p><button class="primary">Đặt hàng</button></form>`;
  renderCartCount();
}

$('productGrid').addEventListener('click',e=>{const id=e.target.dataset.add;if(!id)return;cart[id]=(cart[id]||0)+1;saveCart();renderCart();$('cartOverlay').classList.add('open')});
$('cartContent').addEventListener('click',e=>{const plus=e.target.dataset.plus,minus=e.target.dataset.minus;if(plus){cart[plus]=(cart[plus]||0)+1;saveCart();renderCart()}if(minus){cart[minus]=(cart[minus]||0)-1;if(cart[minus]<=0)delete cart[minus];saveCart();renderCart()}});
$('cartContent').addEventListener('submit',async e=>{if(e.target.id!=='checkoutForm')return;e.preventDefault();const phone=$('orderPhone').value.trim();if(!/^[0+]?\d{9,12}$/.test(phone.replace(/[\s.-]/g,''))){$('orderError').textContent='Vui lòng nhập số điện thoại hợp lệ.';return}const btn=e.target.querySelector('button');btn.disabled=true;$('orderError').textContent='';try{const order=await api('/api/orders',{method:'POST',body:{name:$('orderName').value.trim(),phone,address:$('orderAddress').value.trim(),time:$('orderTime').value.trim(),note:$('orderNote').value.trim(),payment:$('orderPayment').value,items:Object.entries(cart).map(([id,qty])=>({id,qty}))}});cart={};saveCart();const bankQr=settings.bankQr?'<img src="'+settings.bankQr+'" alt="QR chuyển khoản" style="width:min(220px,80%);margin-top:8px;border-radius:12px;border:1px solid var(--line)">':'';$('cartContent').innerHTML=`<div class="cart-empty" style="color:var(--ink)"><h3>Đặt hàng thành công! 🎉</h3><p>Mã đơn: <b>${order.id}</b></p><p>Tổng tiền sản phẩm: <b>${money(order.total)}</b></p><p>${order.shippingStatus}</p>${order.payment==='Chuyển khoản'?`<p>Chuyển khoản: ${settings.bank||''}<br>Nội dung: ${order.id}</p>${bankQr}`:''}<button class="primary" id="continueShopping">Tiếp tục mua</button></div>`}catch(err){$('orderError').textContent=err.message;btn.disabled=false}});
$('cartContent').addEventListener('click',e=>{if(e.target.id==='continueShopping'){$('cartOverlay').classList.remove('open');renderCart()}});

$('cartBtn').onclick=()=>{$('cartOverlay').classList.add('open')};$('closeCart').onclick=()=>{$('cartOverlay').classList.remove('open')};$('cartOverlay').onclick=e=>{if(e.target.id==='cartOverlay')e.currentTarget.classList.remove('open')};
$('goMenu').onclick=()=>$('menu').scrollIntoView({behavior:'smooth'});$('shopNav').onclick=$('goShop').onclick=()=>{showPage('shop');history.pushState({},'','/')};$('mineNav').onclick=()=>{showPage('mine');history.pushState({},'','/')};

$('searchOrder').addEventListener('submit',async e=>{e.preventEventDefault?.();e.preventDefault();try{const orders=await api('/api/orders/search',{method:'POST',body:{phone:$('searchPhone').value}});$('mineList').innerHTML=orders.length?orders.map(o=>`<div class="mine-order order-card"><div class="order-top"><b>${o.id}</b><span class="status ${o.status}">${statusNames[o.status]||o.status}</span></div><p>${o.items.map(i=>`${i.name} × ${i.qty}`).join('<br>')}</p><b>${money(o.total)}</b></div>`).join(''):'<p class="loading">Không tìm thấy đơn hàng.</p>'}catch(err){$('mineList').innerHTML=`<p class="loading">${err.message}</p>`}});

function syncAdmin(){
  if(adminToken){$('loginPanel').classList.add('hidden');$('adminContent').classList.remove('hidden');$('logoutBtn').classList.remove('hidden');loadAdmin()}else{$('loginPanel').classList.remove('hidden');$('adminContent').classList.add('hidden');$('logoutBtn').classList.add('hidden')}
}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();try{const r=await api('/api/admin/login',{method:'POST',body:{password:$('adminPassword').value}});adminToken=r.token;sessionStorage.setItem('adminToken',adminToken);syncAdmin()}catch(err){$('loginError').textContent=err.message}});
$('logoutBtn').onclick=()=>{adminToken='';sessionStorage.removeItem('adminToken');syncAdmin()};

async function loadAdmin(){try{[adminOrders,adminProducts,settings]=await Promise.all([api('/api/admin/orders'),api('/api/admin/products'),api('/api/admin/settings')]);renderAdmin();renderSettings()}catch(e){adminToken='';sessionStorage.removeItem('adminToken');syncAdmin()}}
function renderAdmin(){
 const today=new Date().toISOString().slice(0,10),newCount=adminOrders.filter(o=>o.status==='new').length,todayCount=adminOrders.filter(o=>o.createdAt.slice(0,10)===today&&o.status!=='cancelled').length,revenue=adminOrders.filter(o=>o.status==='done').reduce((n,o)=>n+o.total,0);
 $('stats').innerHTML=[['Đơn mới',newCount],['Đơn hôm nay',todayCount],['Tổng đơn',adminOrders.length],['Doanh thu',money(revenue)]].map(s=>`<div class="stat"><b>${s[1]}</b><span>${s[0]}</span></div>`).join('');
 const filters=[['all','Tất cả'],...Object.entries(statusNames).map(([k,v])=>[k,v])];$('orderFilters').innerHTML=filters.map(f=>`<button class="filter ${filter===f[0]?'active':''}" data-filter="${f[0]}">${f[1]}</button>`).join('');
 const list=adminOrders.filter(o=>filter==='all'||o.status===filter);
 $('orderList').innerHTML=list.length?list.map(o=>`<div class="order-card"><div class="order-top"><b>${o.id}</b><span class="status ${o.status}">${statusNames[o.status]||o.status}</span></div><p class="muted"><b>${o.name}</b> · ${o.phone}<br>${o.address}${o.time?'<br>Nhận: '+o.time:''}${o.note?'<br>Ghi chú: '+o.note:''}</p><p>${o.items.map(i=>i.name+' × '+i.qty).join('<br>')}</p><div class="order-top"><b>${money(o.total)}</b><select data-status="${o.id}">${Object.entries(statusNames).map(([k,v])=>`<option value="${k}" ${o.status===k?'selected':''}>${v}</option>`).join('')}</select></div></div>`).join(''):'<p class="loading">Chưa có đơn hàng.</p>';
 $('adminProducts').innerHTML=adminProducts.map(p=>`<div class="admin-product"><div class="product-thumb">${p.image?`<img src="${p.image}" alt="">`:p.emoji||'🍡'}<div><b>${p.name}</b><br><span>${money(p.price)}</span></div></div><div><button class="text-btn" data-edit="${p.id}">Sửa</button> <button class="text-btn" data-delete="${p.id}">Xoá</button></div></div>`).join('')||'<p class="loading">Chưa có sản phẩm.</p>';
}
$('orderFilters').onclick=e=>{if(!e.target.dataset.filter)return;filter=e.target.dataset.filter;renderAdmin()};
$('orderList').onchange=async e=>{if(!e.target.dataset.status)return;try{await api('/api/admin/orders/'+e.target.dataset.status,{method:'PATCH',body:{status:e.target.value}});loadAdmin()}catch(err){alert(err.message)}};

function readImage(file){return new Promise((resolve,reject)=>{if(!file)return resolve('');if(file.size>4*1024*1024)return reject(new Error('Ảnh phải nhỏ hơn 4MB.'));const r=new FileReader;r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}
$('productForm').addEventListener('submit',async e=>{e.preventDefault();try{const file=$('productImage').files[0];const image=await readImage(file);const id=$('productId').value;const old=adminProducts.find(p=>p.id===id);const product={id:id||undefined,name:$('productName').value,description:$('productDescription').value,price:$('productPrice').value,emoji:$('productEmoji').value,image:image||(old?.image||''),available:true};await api('/api/admin/products',{method:'POST',body:product});resetProductForm();loadAdmin()}catch(err){$('productError').textContent=err.message}});
function resetProductForm(){ $('productForm').reset();$('productId').value='';$('productEmoji').value='🍡';$('productFormTitle').textContent='Thêm sản phẩm';$('productCancel').classList.add('hidden'); }
$('productCancel').onclick=resetProductForm;
$('adminProducts').onclick=e=>{const edit=e.target.dataset.edit,del=e.target.dataset.delete;if(edit){const p=adminProducts.find(x=>x.id===edit);$('productId').value=p.id;$('productName').value=p.name;$('productDescription').value=p.description||'';$('productPrice').value=p.price;$('productEmoji').value=p.emoji||'🍡';$('productFormTitle').textContent='Sửa sản phẩm';$('productCancel').classList.remove('hidden');$('productForm').scrollIntoView({behavior:'smooth'})}if(del&&confirm('Xoá sản phẩm này?'))api('/api/admin/products/'+encodeURIComponent(del),{method:'DELETE'}).then(loadAdmin).catch(err=>alert(err.message))};

function renderSettings(){ $('settingName').value=settings.name||'';$('settingPhone').value=settings.phone||'';$('settingAddress').value=settings.address||'';$('settingHours').value=settings.hours||'';$('settingBank').value=settings.bank||'';$('settingAnnouncement').value=settings.announcement||'';$('settingStory').value=settings.story||'';$('settingStoryVideo').value=settings.storyVideo||'';$('settingShippingPolicy').value=settings.shippingPolicy||'';$('settingSheetWebhook').value=settings.sheetWebhook||'';$('settingShipping').value=settings.shippingFee||0;$('settingFree').value=settings.freeShipFrom||200000; }
$('settingsForm').addEventListener('submit',async e=>{e.preventDefault();try{const banner=await readImage($('settingBanner').files[0]);const storyImage=await readImage($('settingStoryImage').files[0]);const bankQr=await readImage($('settingBankQr').files[0]);settings=await api('/api/admin/settings',{method:'PUT',body:{name:$('settingName').value,phone:$('settingPhone').value,address:$('settingAddress').value,hours:$('settingHours').value,bank:$('settingBank').value,bankQr:bankQr||(settings.bankQr||''),sheetWebhook:$('settingSheetWebhook').value.trim(),announcement:$('settingAnnouncement').value,banner:banner||(settings.banner||''),story:$('settingStory').value,storyImage:storyImage||(settings.storyImage||''),storyVideo:$('settingStoryVideo').value.trim(),shippingPolicy:$('settingShippingPolicy').value.trim(),shippingFee:Number($('settingShipping').value),freeShipFrom:Number($('settingFree').value)}});$('settingSaved').textContent='Đã lưu cài đặt.';$('settingBanner').value='';$('settingStoryImage').value='';$('settingBankQr').value='';loadPublic()}catch(err){$('settingSaved').textContent=err.message}});

loadPublic();
if(location.pathname === '/admin'){showPage('admin')}else{showPage('shop')}
window.addEventListener('popstate',()=>{location.pathname === '/admin'?showPage('admin'):showPage('shop')});
