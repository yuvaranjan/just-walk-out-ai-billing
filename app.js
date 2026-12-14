// Just Walk Out — AI Automated Billing Demo
// Zero-backend static app: Smart Shelf Simulator + Browser TensorFlow.js COCO-SSD Live Camera AI

const SHELF_ITEMS = [
  { id: 'coffee', name: 'Cold Brew Coffee', emoji: '☕', usd: 4.5, inr: 180, weight: 380, stock: 6 },
  { id: 'water', name: 'Sparkling Water', emoji: '💧', usd: 2.25, inr: 60, weight: 520, stock: 8 },
  { id: 'salad', name: 'Protein Salad Bowl', emoji: '🥗', usd: 8.75, inr: 290, weight: 410, stock: 5 },
  { id: 'sandwich', name: 'Artisan Sandwich', emoji: '🥪', usd: 6.5, inr: 220, weight: 290, stock: 5 },
  { id: 'choco', name: 'Dark Chocolate Bar', emoji: '🍫', usd: 3.25, inr: 140, weight: 110, stock: 10 },
  { id: 'apples', name: 'Fresh Apples Pack', emoji: '🍎', usd: 4.0, inr: 160, weight: 450, stock: 6 }
];

// Maps real-world COCO-SSD object classes to retail SKUs for classroom webcam demos
const COCO_SKU_MAP = {
  bottle: { id: 'cam_bottle', name: 'Smart Beverage Bottle', emoji: '🧴', usd: 2.5, inr: 80, weight: 500 },
  cup: { id: 'cam_cup', name: 'Artisan Iced Coffee', emoji: '🥤', usd: 4.25, inr: 160, weight: 360 },
  'cell phone': { id: 'cam_phone', name: 'Prepaid Mobile Accessory', emoji: '📱', usd: 14.99, inr: 499, weight: 185 },
  book: { id: 'cam_book', name: 'Bestseller Paperback', emoji: '📘', usd: 11.5, inr: 350, weight: 320 },
  laptop: { id: 'cam_laptop', name: 'Tech Sleeve Bundle', emoji: '💻', usd: 24.0, inr: 899, weight: 650 },
  mouse: { id: 'cam_mouse', name: 'Wireless Desk Mouse', emoji: '🖱️', usd: 18.0, inr: 699, weight: 120 },
  keyboard: { id: 'cam_kb', name: 'Compact Travel Keyboard', emoji: '⌨️', usd: 29.0, inr: 1199, weight: 480 },
  backpack: { id: 'cam_bag', name: 'Reusable Smart Tote', emoji: '🎒', usd: 12.0, inr: 399, weight: 410 },
  handbag: { id: 'cam_tote', name: 'Canvas Eco Bag', emoji: '👜', usd: 7.5, inr: 249, weight: 260 },
  apple: { id: 'cam_apple', name: 'Organic Honeycrisp Apple', emoji: '🍎', usd: 1.5, inr: 65, weight: 190 },
  banana: { id: 'cam_banana', name: 'Fresh Banana Bunch', emoji: '🍌', usd: 1.8, inr: 55, weight: 340 },
  orange: { id: 'cam_orange', name: 'Valencia Orange', emoji: '🍊', usd: 1.4, inr: 50, weight: 175 },
  scissors: { id: 'cam_scissors', name: 'Stationery Craft Shears', emoji: '✂️', usd: 5.5, inr: 180, weight: 110 },
  remote: { id: 'cam_remote', name: 'Smart Home Controller', emoji: '🎛️', usd: 16.0, inr: 599, weight: 140 },
  clock: { id: 'cam_clock', name: 'Minimalist Desk Timer', emoji: '⏱️', usd: 13.5, inr: 450, weight: 220 }
};

const state = {
  currency: 'USD',
  cart: {}, // id -> { item, qty }
  shelfCounts: Object.fromEntries(SHELF_ITEMS.map((i) => [i.id, i.stock])),
  startTime: Date.now(),
  token: `JWO-${Math.floor(1000 + Math.random() * 9000)}`,
  // Camera state
  model: null,
  stream: null,
  facingMode: 'environment',
  detecting: false,
  rafId: null,
  dwellTarget: null,
  dwellStart: 0,
  cooldownUntil: {}
};

const DWELL_LOCK_MS = 1200;
const COOLDOWN_MS = 3500;

// DOM helpers
const $ = (id) => document.getElementById(id);

function formatPrice(usd, inr) {
  return state.currency === 'USD' ? `$${usd.toFixed(2)}` : `₹${inr.toFixed(0)}`;
}

function elapsedStr() {
  const sec = Math.floor((Date.now() - state.startTime) / 1000);
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function playBeep(freq = 660, duration = 0.08) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio context restrictions if user hasn't interacted yet
  }
}

function addLog(tagClass, tagText, message) {
  const ul = $('telemetryLog');
  const li = document.createElement('li');
  li.innerHTML = `<span class="log-time">${elapsedStr()}</span> <span class="log-tag ${tagClass}">${tagText}</span> ${message}`;
  ul.prepend(li);
  while (ul.children.length > 35) {
    ul.removeChild(ul.lastChild);
  }
}

// Render shelves
function renderShelves() {
  const grid = $('shelfGrid');
  grid.innerHTML = '';
  SHELF_ITEMS.forEach((item) => {
    const remaining = state.shelfCounts[item.id];
    const inCart = state.cart[item.id]?.qty || 0;
    const totalWeightG = remaining * item.weight;

    const card = document.createElement('div');
    card.className = `shelf-card ${inCart > 0 ? 'active-pick' : ''}`;
    card.innerHTML = `
      <div class="shelf-top">
        <span class="item-emoji">${item.emoji}</span>
        <span class="shelf-price">${formatPrice(item.usd, item.inr)}</span>
      </div>
      <div class="shelf-name">${item.name}</div>
      <div class="sensor-strip">
        <span>Load Cell: <strong>${totalWeightG}g</strong></span>
        <span>Shelf: <strong>${remaining}/${item.stock}</strong></span>
      </div>
      <div class="shelf-actions">
        <button class="btn-pick" type="button" ${remaining === 0 ? 'disabled' : ''}>Pick Up</button>
        <button class="btn-return" type="button" ${inCart === 0 ? 'disabled' : ''}>Put Back</button>
      </div>
    `;

    card.querySelector('.btn-pick').addEventListener('click', () => pickShelfItem(item));
    card.querySelector('.btn-return').addEventListener('click', () => returnShelfItem(item));
    grid.appendChild(card);
  });
}

function pickShelfItem(item) {
  if (state.shelfCounts[item.id] <= 0) return;
  state.shelfCounts[item.id] -= 1;
  addToCart(item);
  playBeep(720, 0.08);
  addLog(
    'add',
    'CV+WT',
    `Picked <strong>${item.name}</strong> (CV 97% + Shelf Δ -${item.weight}g) → Added to cart.`
  );
  renderAll();
}

function returnShelfItem(item) {
  if (!state.cart[item.id] || state.cart[item.id].qty <= 0) return;
  state.shelfCounts[item.id] = Math.min(item.stock, state.shelfCounts[item.id] + 1);
  removeFromCart(item.id);
  playBeep(440, 0.09);
  addLog(
    'rem',
    'PUTBACK',
    `Returned <strong>${item.name}</strong> (Shelf Δ +${item.weight}g) → Removed from cart.`
  );
  renderAll();
}

function addToCart(item) {
  if (!state.cart[item.id]) {
    state.cart[item.id] = { item, qty: 0 };
  }
  state.cart[item.id].qty += 1;
}

function removeFromCart(id) {
  if (!state.cart[id]) return;
  state.cart[id].qty -= 1;
  if (state.cart[id].qty <= 0) {
    delete state.cart[id];
  }
}

function renderCart() {
  const container = $('cartItems');
  const entries = Object.values(state.cart);
  const totalQty = entries.reduce((acc, e) => acc + e.qty, 0);
  $('cartCount').textContent = totalQty;
  $('btnWalkOut').disabled = totalQty === 0;

  if (entries.length === 0) {
    container.innerHTML = `
      <div class="empty-cart">
        <span>🛍️</span>
        <p>Your virtual cart is empty.<br/>Pick an item from a shelf or show one to the camera.</p>
      </div>`;
    $('subtotalVal').textContent = formatPrice(0, 0);
    $('taxVal').textContent = formatPrice(0, 0);
    $('totalVal').textContent = formatPrice(0, 0);
    return;
  }

  container.innerHTML = '';
  let subUsd = 0;
  let subInr = 0;

  entries.forEach(({ item, qty }) => {
    subUsd += item.usd * qty;
    subInr += item.inr * qty;

    const row = document.createElement('div');
    row.className = 'cart-row';
    row.innerHTML = `
      <div class="cart-row-info">
        <span class="cart-row-name">${item.emoji} ${item.name}</span>
        <span class="cart-row-meta">${item.weight}g each</span>
      </div>
      <div class="cart-row-ctrl">
        <button class="qty-btn btn-dec" type="button" title="Put Back">−</button>
        <span>${qty}</span>
        <button class="qty-btn btn-inc" type="button" title="Pick Another">+</button>
        <span class="cart-row-price">${formatPrice(item.usd * qty, item.inr * qty)}</span>
      </div>
    `;

    row.querySelector('.btn-dec').addEventListener('click', () => {
      if (state.shelfCounts[item.id] !== undefined) {
        returnShelfItem(item);
      } else {
        removeFromCart(item.id);
        addLog('rem', 'PUTBACK', `Removed <strong>${item.name}</strong> from virtual cart.`);
        renderAll();
      }
    });
    row.querySelector('.btn-inc').addEventListener('click', () => {
      if (state.shelfCounts[item.id] !== undefined) {
        pickShelfItem(item);
      } else {
        addToCart(item);
        addLog('add', 'CV+WT', `Added +1 <strong>${item.name}</strong> to virtual cart.`);
        renderAll();
      }
    });

    container.appendChild(row);
  });

  const taxUsd = subUsd * 0.05;
  const taxInr = subInr * 0.05;
  $('subtotalVal').textContent = formatPrice(subUsd, subInr);
  $('taxVal').textContent = formatPrice(taxUsd, taxInr);
  $('totalVal').textContent = formatPrice(subUsd + taxUsd, subInr + taxInr);
}

function renderAll() {
  renderShelves();
  renderCart();
}

// Edge Case Lab
$('btnEdgeOccluded').addEventListener('click', () => {
  const salad = SHELF_ITEMS[2];
  if (state.shelfCounts[salad.id] > 0) {
    state.shelfCounts[salad.id] -= 1;
    addToCart(salad);
  }
  playBeep(620, 0.09);
  addLog(
    'fuse',
    'FUSION',
    `Hand/bag occluded camera (CV 42%). Load cell registered exact <strong>-${salad.weight}g</strong> on Salad shelf → Fusion resolved <strong>${salad.name}</strong> (96% conf).`
  );
  renderAll();
});

$('btnEdgeWrongShelf').addEventListener('click', () => {
  const coffee = SHELF_ITEMS[0];
  if (state.cart[coffee.id]?.qty > 0) {
    removeFromCart(coffee.id);
    state.shelfCounts[coffee.id] = Math.min(coffee.stock, state.shelfCounts[coffee.id] + 1);
    addLog(
      'fuse',
      'FUSION',
      `Item returned onto Sandwich shelf (+${coffee.weight}g weight mismatch). Overhead CV tracked <strong>${coffee.name}</strong> identity → Removed cleanly with zero mischarge.`
    );
  } else {
    addLog(
      'fuse',
      'FUSION',
      `Wrong-shelf test: Shopper placed Cold Brew onto Sandwich shelf (+380g). CV + weight signature prevented false Sandwich charge.`
    );
  }
  playBeep(500, 0.09);
  renderAll();
});

// Currency Toggle
$('btnUsd').addEventListener('click', () => {
  state.currency = 'USD';
  $('btnUsd').classList.add('active');
  $('btnInr').classList.remove('active');
  renderAll();
});
$('btnInr').addEventListener('click', () => {
  state.currency = 'INR';
  $('btnInr').classList.add('active');
  $('btnUsd').classList.remove('active');
  renderAll();
});

// Tabs
function switchTab(tabKey) {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    const active = b.dataset.tab === tabKey;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.tab-content').forEach((c) => {
    c.classList.toggle('active', c.id === `tab-${tabKey}`);
  });
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});
$('jumpToCamBtn').addEventListener('click', () => switchTab('camera'));

// Walk Out Receipt Modal
$('btnWalkOut').addEventListener('click', () => {
  const entries = Object.values(state.cart);
  if (entries.length === 0) return;

  playBeep(880, 0.14);
  $('recToken').textContent = state.token;
  $('recDwell').textContent = elapsedStr();
  $('recDate').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const list = $('receiptItems');
  list.innerHTML = '';
  let subUsd = 0;
  let subInr = 0;

  entries.forEach(({ item, qty }) => {
    subUsd += item.usd * qty;
    subInr += item.inr * qty;
    const row = document.createElement('div');
    row.className = 'rec-item-row';
    row.innerHTML = `<span>${qty}× ${item.name}</span><strong>${formatPrice(item.usd * qty, item.inr * qty)}</strong>`;
    list.appendChild(row);
  });

  const taxUsd = subUsd * 0.05;
  const taxInr = subInr * 0.05;
  $('recSub').textContent = formatPrice(subUsd, subInr);
  $('recTax').textContent = formatPrice(taxUsd, taxInr);
  $('recTotal').textContent = formatPrice(subUsd + taxUsd, subInr + taxInr);

  $('receiptModal').classList.remove('hidden');
  addLog('add', 'EXIT', `Shopper ${state.token} walked out Gate #02. Billed ${formatPrice(subUsd + taxUsd, subInr + taxInr)} automatically.`);
});

function resetTrip() {
  state.cart = {};
  state.shelfCounts = Object.fromEntries(SHELF_ITEMS.map((i) => [i.id, i.stock]));
  state.startTime = Date.now();
  state.token = `JWO-${Math.floor(1000 + Math.random() * 9000)}`;
  $('shopperToken').textContent = state.token;
  $('receiptModal').classList.add('hidden');
  addLog('info', 'GATE', `New shopper session ${state.token} initialized.`);
  renderAll();
}

$('btnClearCart').addEventListener('click', resetTrip);
$('btnNewTrip').addEventListener('click', resetTrip);
$('btnPrintReceipt').addEventListener('click', () => window.print());

// Live Camera AI (TensorFlow.js COCO-SSD)
async function ensureModelLoaded() {
  if (state.model) return state.model;
  $('modelStatus').classList.remove('hidden');
  $('modelStatusText').textContent = 'Loading COCO-SSD Neural Net...';
  state.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
  $('modelStatusText').textContent = 'COCO-SSD Ready';
  setTimeout(() => $('modelStatus').classList.add('hidden'), 1200);
  addLog('info', 'MODEL', 'TensorFlow.js COCO-SSD loaded locally in browser.');
  return state.model;
}

async function startCamera() {
  try {
    await ensureModelLoaded();
    if (state.stream) stopCamera();

    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: state.facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    const video = $('webcam');
    video.srcObject = state.stream;
    await video.play();

    $('camPlaceholder').classList.add('hidden');
    $('btnStartCam').textContent = 'Stop Camera';
    $('btnFlipCam').disabled = false;
    state.detecting = true;
    addLog('info', 'CAM', 'Overhead vision stream active.');
    detectLoop();
  } catch (err) {
    addLog('rem', 'CAM', `Camera unavailable (${err.message}). Use Simulate Frame or Smart Store Simulator.`);
    alert('Camera access was blocked or unavailable. You can still test with "Simulate Frame" or the Smart Store Simulator!');
  }
}

function stopCamera() {
  state.detecting = false;
  if (state.rafId) cancelAnimationFrame(state.rafId);
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
    state.stream = null;
  }
  $('webcam').srcObject = null;
  $('camPlaceholder').classList.remove('hidden');
  $('btnStartCam').textContent = 'Start Camera';
  $('btnFlipCam').disabled = true;
  const ctx = $('overlayCanvas').getContext('2d');
  ctx.clearRect(0, 0, $('overlayCanvas').width, $('overlayCanvas').height);
}

$('btnStartCam').addEventListener('click', () => {
  if (state.detecting) stopCamera();
  else startCamera();
});

$('btnFlipCam').addEventListener('click', () => {
  state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
  if (state.detecting) startCamera();
});

async function detectLoop() {
  if (!state.detecting) return;
  const video = $('webcam');
  const canvas = $('overlayCanvas');
  if (video.readyState >= 2 && state.model) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const predictions = await state.model.detect(video);
    const retailHits = predictions.filter((p) => p.score >= 0.52 && COCO_SKU_MAP[p.class]);

    retailHits.forEach((p) => {
      const [x, y, w, h] = p.bbox;
      const sku = COCO_SKU_MAP[p.class];
      const conf = Math.round(p.score * 100);
      ctx.strokeStyle = '#2EC4B6';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);

      const label = `${sku.emoji} ${sku.name} (${conf}%)`;
      ctx.font = 'bold 16px "Segoe UI", sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(11, 16, 40, 0.86)';
      ctx.fillRect(x, Math.max(0, y - 28), tw + 16, 26);
      ctx.fillStyle = '#FFC857';
      ctx.fillText(label, x + 8, Math.max(18, y - 9));
    });

    updateFusionTelemetry(retailHits[0] || null);
  }
  state.rafId = requestAnimationFrame(detectLoop);
}

function updateFusionTelemetry(topHit) {
  const now = Date.now();
  if (!topHit) {
    state.dwellTarget = null;
    $('dwellProgress').style.width = '0%';
    $('dwellTargetName').textContent = 'Waiting for object...';
    $('telVision').textContent = '—';
    $('telWeight').textContent = '—';
    $('telFused').textContent = '—';
    return;
  }

  const sku = COCO_SKU_MAP[topHit.class];
  const cvPct = Math.round(topHit.score * 100);
  const fusedPct = Math.min(99, Math.round(cvPct * 0.55 + 98 * 0.45));

  $('telVision').textContent = `${topHit.class} (${cvPct}%)`;
  $('telWeight').textContent = `-${sku.weight}g delta`;
  $('telFused').textContent = `${fusedPct}% LOCK`;

  if (state.cooldownUntil[sku.id] && now < state.cooldownUntil[sku.id]) {
    $('dwellTargetName').textContent = `${sku.name} (Recently Added)`;
    $('dwellProgress').style.width = '100%';
    return;
  }

  if (state.dwellTarget !== sku.id) {
    state.dwellTarget = sku.id;
    state.dwellStart = now;
  }

  const elapsed = now - state.dwellStart;
  const pct = Math.min(100, Math.round((elapsed / DWELL_LOCK_MS) * 100));
  $('dwellTargetName').textContent = `${sku.emoji} ${sku.name} (${pct}%)`;
  $('dwellProgress').style.width = `${pct}%`;

  if (elapsed >= DWELL_LOCK_MS) {
    state.cooldownUntil[sku.id] = now + COOLDOWN_MS;
    state.dwellTarget = null;
    addToCart(sku);
    playBeep(780, 0.09);
    addLog(
      'add',
      'VISION',
      `Detected <strong>${sku.name}</strong> (CV ${cvPct}% + Load Cell -${sku.weight}g) → Added to cart.`
    );
    renderCart();
  }
}

// Simulate Frame fallback for environments without camera
$('btnSampleDetect').addEventListener('click', () => {
  const keys = ['bottle', 'cup', 'cell phone', 'book', 'apple'];
  const pickKey = keys[Math.floor(Math.random() * keys.length)];
  const sku = COCO_SKU_MAP[pickKey];
  $('telVision').textContent = `${pickKey} (94%)`;
  $('telWeight').textContent = `-${sku.weight}g delta`;
  $('telFused').textContent = `96% LOCK`;
  $('dwellTargetName').textContent = `${sku.emoji} ${sku.name} (Simulated Lock)`;
  $('dwellProgress').style.width = '100%';
  addToCart(sku);
  playBeep(760, 0.08);
  addLog('add', 'SIM-CV', `Simulated detection: <strong>${sku.name}</strong> (CV 94% + Δ -${sku.weight}g).`);
  renderCart();
});

// Dwell timer tick
setInterval(() => {
  $('dwellTimer').textContent = elapsedStr();
}, 1000);

// Initial render
$('shopperToken').textContent = state.token;
renderAll();
