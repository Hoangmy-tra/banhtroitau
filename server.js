const express = require('express');
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'admin123');
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

if (process.env.NODE_ENV === 'production' && !supabase) {
  throw new Error('Production requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
}
if (process.env.NODE_ENV === 'production' && !ADMIN_PASSWORD) {
  throw new Error('Production requires ADMIN_PASSWORD.');
}

app.use(express.json({ limit: '12mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = (process.env.FRONTEND_URL || '').split(',').map(value => value.trim()).filter(Boolean);
  const isAllowedOrigin = !origin || allowedOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && !allowedOrigins.length);
  if (isAllowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const seed = {
  settings: {
    name: 'Bánh Trôi Tàu Nhà Làm',
    phone: '0900 000 000',
    address: 'Giao nội thành',
    hours: '8:00 – 20:00',
    bank: 'Ngân hàng: Vietcombank · STK: 0123456789 · Chủ TK: BANH TROI TAU',
    bankQr: '',
    sheetWebhook: '',
    announcement: '',
    banner: '',
    story: 'Bánh trôi tàu là món ăn ấm áp, gắn với những buổi tối se lạnh và bữa quây quần của gia đình. Chúng tôi làm từng mẻ bánh tươi mỗi ngày để bạn có được hương vị quen thuộc ngay tại nhà.',
    storyImage: '',
    storyVideo: '',
    shippingFee: 15000,
    freeShipFrom: 200000,
    shippingPolicy: 'Freeship trong nội khu Vinhomes Smart City hoặc cho đơn từ 200.000đ trở lên. Giao nội thành phụ thu 15.000–30.000đ; phí cụ thể sẽ được xác nhận khi đặt và thanh toán sau.'
  },
  products: [
    { id: 'banh-truyen-thong', name: 'Bánh trôi tàu truyền thống', description: 'Mè đen bùi, vỏ nếp mềm, nước gừng thơm ấm.', price: 45000, emoji: '🍡', image: '', available: true },
    { id: 'banh-dau-xanh', name: 'Bánh trôi tàu đậu xanh', description: 'Nhân đậu xanh mịn ngọt dịu, nước đường gừng.', price: 48000, emoji: '🟠', image: '', available: true },
    { id: 'combo-gia-dinh', name: 'Combo gia đình', description: 'Mix nhân truyền thống và đậu xanh, phục vụ 4–6 người.', price: 150000, emoji: '🎁', image: '', available: true }
  ],
  orders: []
};

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function normalizedPhone(phone) {
  return String(phone || '').replace(/[\s.-]/g, '');
}

async function initializeSupabase() {
  if (!supabase) return;
  const data = loadData();
  const [{ data: settingsRow, error: settingsError }, { data: productRows, error: productsError }, { data: orderRows, error: ordersError }] = await Promise.all([
    supabase.from('store_settings').select('id').eq('id', 'shop').maybeSingle(),
    supabase.from('products').select('id').limit(1),
    supabase.from('orders').select('id').limit(1)
  ]);
  if (settingsError) throw settingsError;
  if (productsError) throw productsError;
  if (ordersError) throw ordersError;
  if (!settingsRow) {
    const { error } = await supabase.from('store_settings').insert({ id: 'shop', data: data.settings });
    if (error) throw error;
  }
  if (!productRows.length && data.products.length) {
    const { error } = await supabase.from('products').insert(data.products.map((product, index) => ({ id: product.id, data: product, sort_order: index })));
    if (error) throw error;
  }
  if (!orderRows.length && data.orders.length) {
    const { error } = await supabase.from('orders').insert(data.orders.map(order => ({
      id: order.id,
      data: order,
      phone_normalized: normalizedPhone(order.phone),
      status: order.status,
      created_at: order.createdAt
    })));
    if (error) throw error;
  }
}

async function getSettings() {
  if (!supabase) return loadData().settings;
  const { data, error } = await supabase.from('store_settings').select('data').eq('id', 'shop').single();
  if (error) throw error;
  return data.data;
}

async function putSettings(settings) {
  if (!supabase) {
    const data = loadData();
    data.settings = settings;
    saveData(data);
    return settings;
  }
  const { error } = await supabase.from('store_settings').upsert({ id: 'shop', data: settings });
  if (error) throw error;
  return settings;
}

async function getProducts(includeUnavailable = false) {
  if (!supabase) {
    const products = loadData().products;
    return includeUnavailable ? products : products.filter(product => product.available);
  }
  let query = supabase.from('products').select('data').order('sort_order');
  if (!includeUnavailable) query = query.eq('available', true);
  const { data, error } = await query;
  if (error) throw error;
  return data.map(row => row.data);
}

async function getOrders(phone) {
  if (!supabase) {
    const orders = loadData().orders;
    return phone ? orders.filter(order => normalizedPhone(order.phone) === phone) : orders;
  }
  let query = supabase.from('orders').select('data').order('created_at', { ascending: false });
  if (phone) query = query.eq('phone_normalized', phone);
  const { data, error } = await query;
  if (error) throw error;
  return data.map(row => row.data);
}

async function saveOrder(order) {
  if (!supabase) {
    const data = loadData();
    data.orders.unshift(order);
    saveData(data);
    return;
  }
  const { error } = await supabase.from('orders').insert({
    id: order.id,
    data: order,
    phone_normalized: normalizedPhone(order.phone),
    status: order.status,
    created_at: order.createdAt
  });
  if (error) throw error;
}

async function updateOrder(order) {
  if (!supabase) {
    const data = loadData();
    const index = data.orders.findIndex(item => item.id === order.id);
    if (index < 0) return false;
    data.orders[index] = order;
    saveData(data);
    return true;
  }
  const { data, error } = await supabase.from('orders').update({ data: order, status: order.status }).eq('id', order.id).select('id').maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function saveProduct(product, sortOrder) {
  if (!supabase) {
    const data = loadData();
    const index = data.products.findIndex(item => item.id === product.id);
    if (index >= 0) data.products[index] = product;
    else data.products.push(product);
    saveData(data);
    return index >= 0;
  }
  const { data: existing, error: selectError } = await supabase.from('products').select('id').eq('id', product.id).maybeSingle();
  if (selectError) throw selectError;
  const { error } = await supabase.from('products').upsert({
    id: product.id,
    data: product,
    available: product.available,
    sort_order: sortOrder
  });
  if (error) throw error;
  return Boolean(existing);
}

async function deleteProduct(id) {
  if (!supabase) {
    const data = loadData();
    data.products = data.products.filter(product => product.id !== id);
    saveData(data);
    return;
  }
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

async function syncOrderToSheet(order) {
  const settings = await getSettings();
  const webhook = settings.sheetWebhook;
  if (!webhook) return;
  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...order,
        itemsText: (order.items || []).map(i => `${i.name} x${i.qty}`).join(' | '),
        createdAtText: new Date(order.createdAt).toLocaleString('vi-VN')
      })
    });
  } catch (error) {
    console.error('Không đồng bộ được Google Sheet:', error.message);
  }
}

function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (token !== ADMIN_PASSWORD) return res.status(401).json({ error: 'Bạn chưa đăng nhập quản trị.' });
  next();
}

app.get('/api/settings', async (req, res) => {
  const { sheetWebhook, ...publicSettings } = await getSettings();
  res.json(publicSettings);
});
app.get('/api/products', async (req, res) => res.json(await getProducts()));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.post('/api/orders', async (req, res) => {
  const b = req.body;
  if (!b.name?.trim() || !/^\+?\d{9,12}$/.test((b.phone || '').replace(/[\s.-]/g, '')) || !b.address?.trim()) {
    return res.status(400).json({ error: 'Vui lòng nhập họ tên, số điện thoại và địa chỉ hợp lệ.' });
  }
  if (!Array.isArray(b.items) || b.items.length === 0) return res.status(400).json({ error: 'Giỏ hàng đang trống.' });

  let subtotal = 0;
  const availableProducts = await getProducts();
  const items = b.items.map(item => {
    const product = availableProducts.find(p => p.id === item.id);
    if (!product) throw new Error('Sản phẩm không tồn tại');
    const qty = Math.max(1, Math.min(99, Number(item.qty) || 1));
    subtotal += product.price * qty;
    return { id: product.id, name: product.name, price: product.price, qty };
  });
  const order = {
    id: 'BT' + Date.now().toString().slice(-8),
    name: b.name.trim(), phone: b.phone.trim(), address: b.address.trim(),
    time: (b.time || '').trim(), note: (b.note || '').trim(), payment: b.payment === 'bank' ? 'Chuyển khoản' : 'Thanh toán khi nhận hàng (COD)',
    items, subtotal, shippingFee: null, shippingStatus: 'Phí giao sẽ xác nhận riêng và thanh toán sau', shippingPolicy: (await getSettings()).shippingPolicy,
    total: subtotal,
    status: 'new', createdAt: new Date().toISOString()
  };
  await saveOrder(order);
  syncOrderToSheet(order).catch(console.error);
  res.status(201).json(order);
});

app.post('/api/orders/search', async (req, res) => {
  const phone = normalizedPhone(req.body.phone);
  if (!phone) return res.status(400).json({ error: 'Vui lòng nhập số điện thoại.' });
  res.json(await getOrders(phone));
});

app.post('/api/admin/login', (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) return res.status(401).json({ error: 'Sai mật khẩu quản trị.' });
  res.json({ token: ADMIN_PASSWORD });
});
app.get('/api/admin/orders', requireAdmin, async (req, res) => res.json(await getOrders()));
app.get('/api/admin/settings', requireAdmin, async (req, res) => res.json(await getSettings()));
app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  const orders = await getOrders(); const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  const statuses = ['new', 'confirmed', 'shipping', 'done', 'cancelled'];
  if (!statuses.includes(req.body.status)) return res.status(400).json({ error: 'Trạng thái đơn hàng không hợp lệ.' });
  order.status = req.body.status;
  if (!await updateOrder(order)) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  syncOrderToSheet(order).catch(console.error); res.json(order);
});
app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  const settings = await getSettings();
  res.json(await putSettings({ ...settings, ...req.body }));
});
app.get('/api/admin/products', requireAdmin, async (req, res) => res.json(await getProducts(true)));
app.post('/api/admin/products', requireAdmin, async (req, res) => {
  const p = req.body;
  if (!p.name?.trim() || Number(p.price) <= 0) return res.status(400).json({ error: 'Tên và giá sản phẩm không hợp lệ.' });
  const existingProducts = await getProducts(true);
  const product = { id: p.id || 'sp-' + Date.now(), name: p.name.trim(), description: p.description || '', price: Number(p.price), emoji: p.emoji || '🍡', image: p.image || '', available: p.available !== false };
  const existingIndex = existingProducts.findIndex(item => item.id === product.id);
  const wasUpdated = await saveProduct(product, existingIndex >= 0 ? existingIndex : existingProducts.length);
  res.status(wasUpdated ? 200 : 201).json(product);
});
app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  await deleteProduct(req.params.id); res.status(204).end();
});

app.get('*splat', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

async function start() {
  await initializeSupabase();
  app.listen(PORT, () => console.log(`Bánh Trôi Tàu đang chạy tại http://localhost:${PORT}${supabase ? ' (Supabase)' : ' (local JSON)'}`));
}

start().catch(error => {
  console.error('Không khởi động được backend:', error.message);
  process.exit(1);
});
