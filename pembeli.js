// ====================================
// LYR Coffee (Buyer) - pembeli.js
// ====================================

let cart = JSON.parse(localStorage.getItem('cart')) || [];

function rupiah(n) {
  return Number(n || 0).toLocaleString('id-ID');
}

function getTotals() {
  const sub = cart.reduce((acc, it) => acc + it.price, 0);
  const disc = sub >= 100000 ? Math.round(sub * 0.10) : 0;
  const tot = sub - disc;
  return { sub, disc, tot };
}

function showPage(id, el) {
  document.querySelectorAll('section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('nav a').forEach(a => a.classList.remove('active'));

  const target = document.getElementById(id);
  if (target) target.classList.add('active');
  if (el) el.classList.add('active');
}

function persistCart() {
  localStorage.setItem('cart', JSON.stringify(cart));
}

function addCart(name, price) {
  cart.push({ name, price: Number(price) });
  persistCart();
  render();
}

function addOne(name, price) {
  addCart(name, price);
}

function removeOne(name, price) {
  const idx = cart.findIndex(it => it.name === name && Number(it.price) === Number(price));
  if (idx >= 0) {
    cart.splice(idx, 1);
    persistCart();
    render();
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '<')
    .replaceAll('>', '>')
    .replaceAll('"', '"')
    .replaceAll("'", '&#039;');
}

function render() {
  const cartBox = document.getElementById('cart');
  const { sub, disc, tot } = getTotals();
  if (!cartBox) return;

  if (cart.length === 0) {
    cartBox.innerHTML = `<p style="color:var(--muted); margin:0;">Keranjang masih kosong.</p>`;
  } else {
    const grouped = cart.reduce((acc, it) => {
      const key = it.name + '|' + it.price;
      if (!acc[key]) acc[key] = { name: it.name, price: it.price, qty: 0 };
      acc[key].qty += 1;
      return acc;
    }, {});

    const rows = Object.values(grouped);

    cartBox.innerHTML = rows.map(row => `
      <div class="cart-item">
        <div class="left">
          <strong>${escapeHtml(row.name)}</strong>
          <span>Rp ${rupiah(row.price)} • Qty: ${row.qty}</span>
        </div>

        <div class="qty-controls">
          <button class="qty-btn" type="button" onclick="removeOne('${escapeHtml(row.name)}', ${row.price})">-</button>
          <div class="qty-count">${row.qty}</div>
          <button class="qty-btn" type="button" onclick="addOne('${escapeHtml(row.name)}', ${row.price})">+</button>
        </div>
      </div>
    `).join('');
  }

  const elSubtotal = document.getElementById('subtotal');
  const elDisc = document.getElementById('discount');
  const elTotal = document.getElementById('total');
  const elQrisTotal = document.getElementById('qrisTotal');

  if (elSubtotal) elSubtotal.textContent = rupiah(sub);
  if (elDisc) elDisc.textContent = rupiah(disc);
  if (elTotal) elTotal.textContent = rupiah(tot);
  if (elQrisTotal) elQrisTotal.textContent = rupiah(tot);
}

function printReceipt() {
  const printArea = document.getElementById('printArea');
  if (!printArea) return;

  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html><head><title>Print Struk</title>`);
  w.document.write('<style>body{font-family:Segoe UI, Tahoma, Geneva, Verdana, sans-serif; padding:20px;} hr{border:none;border-top:1px solid #eee;} .muted{color:#6b6b6b;}</style>');
  w.document.write('</head><body>');
  w.document.write(printArea.outerHTML);
  w.document.write('</body></html>');
  w.document.close();
  w.focus();
  w.print();
  w.close();
}

function checkout() {
  if (cart.length === 0) {
    alert('Keranjang kosong');
    return;
  }

  const nama = document.getElementById('nama').value.trim();
  if (!nama) {
    alert('Isi nama dulu!');
    return;
  }

  const alamat = document.getElementById('alamat').value.trim();
  if (!alamat) {
    alert('Isi alamat dulu!');
    return;
  }

  const payment = document.getElementById('payment').value;
  const { tot } = getTotals();

  if (payment === 'QRIS') {
    document.getElementById('qrisTotal').textContent = rupiah(tot);
    document.getElementById('qrisImg').src = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=LYRCOFFEE-' + tot;
    document.getElementById('qrisBox').style.display = 'block';
    return;
  }

  const bayar = parseInt(document.getElementById('payAmount').value, 10) || 0;
  if (bayar < tot) {
    alert('Uang kurang!');
    return;
  }

  finishOrder(payment, bayar);
}

function confirmPayment() {
  finishOrder('QRIS', null);
}

function finishOrder(pay, bayar) {
  const alamat = document.getElementById('alamat').value.trim();
  const nama = document.getElementById('nama').value.trim();
  const { sub, disc, tot } = getTotals();

  const orderID = 'LYR' + Date.now();

  const orderData = {
    orderID,
    nama,
    alamat,
    pembayaran: pay,
    subtotal: sub,
    diskon: disc,
    total: tot,
    status: 'Sedang Diproses',
    tanggal: new Date().toLocaleString(),
    items: cart
  };

  if (window.db && window.firebasePush && window.firebaseRef) {
    window.firebasePush(window.firebaseRef(window.db, 'pesanan'), orderData)
      .catch(err => console.log('Firebase error:', err));
  }

  const grouped = cart.reduce((acc, it) => {
    if (!acc[it.name]) acc[it.name] = { name: it.name, price: it.price, qty: 0 };
    acc[it.name].qty++;
    return acc;
  }, {});

  const itemsHtml = Object.values(grouped)
    .map(item => `<p>${escapeHtml(item.name)} x ${item.qty} - Rp ${rupiah(item.price * item.qty)}</p>`)
    .join('');

  const kembali = bayar == null ? 0 : (bayar - tot);

  const receiptHtml = `
    <div class="receipt" id="printArea">
      <h3>☕ LYR COFFEE</h3>
      <p>Order: <b>${escapeHtml(orderID)}</b></p>
      <p>Tanggal: ${escapeHtml(new Date().toLocaleString())}</p>
      <hr>
      <p>Nama Pembeli: <b>${escapeHtml(nama)}</b></p>
      <p>Alamat: <b>${escapeHtml(alamat)}</b></p>
      ${itemsHtml}
      <hr>
      <p>Subtotal: Rp ${rupiah(sub)}</p>
      <p>Diskon: Rp ${rupiah(disc)}</p>
      <p><b>Total: Rp ${rupiah(tot)}</b></p>
      <hr>
      ${pay === 'QRIS'
        ? '<p><b>Pembayaran QRIS Berhasil</b></p>'
        : `<p>Dibayar: Rp ${rupiah(bayar)}</p><p>Kembalian: Rp ${rupiah(kembali)}</p>`}
      <button onclick="printReceipt()">Print</button>
    </div>
  `;

  const receiptWrap = document.getElementById('receipt');
  receiptWrap.style.display = 'block';
  receiptWrap.innerHTML = receiptHtml;

  cart = [];
  localStorage.removeItem('cart');
  document.getElementById('payAmount').value = '';
  document.getElementById('alamat').value = '';
  render();
}

function getQueueNoInBuyer(order, dataAll) {
  try {
    const all = dataAll || {};
    const proses = Object.entries(all)
      .filter(([, o]) => o && o.status === 'Sedang Diproses')
      .map(([id, o]) => ({ id, ...o, orderID: o?.orderID || id }))
      .sort((a, b) => {
        const ta = Number(String(a.orderID || '').replace(/^LYR/, '')) || 0;
        const tb = Number(String(b.orderID || '').replace(/^LYR/, '')) || 0;
        return ta - tb;
      });

    const idx = proses.findIndex(x => x.orderID === order?.orderID);
    return idx >= 0 ? (idx + 1) : '-';
  } catch (e) {
    return '-';
  }
}

function loadOrders() {
  const box = document.getElementById('ordersList');
  if (!box) return;

  box.innerHTML = 'Memuat realtime...';

  try { window.__ordersUnsub && window.__ordersUnsub(); } catch (e) {}

  try {
    const refPesanan = window.firebaseRef(window.db, 'pesanan');
    window.__ordersUnsub = window.firebaseOnValue(refPesanan, (snapshot) => {
      if (!box) return;

      if (!snapshot.exists()) {
        box.innerHTML = 'Belum ada pesanan';
        return;
      }

      const data = snapshot.val();

      box.innerHTML = Object.entries(data)
        .reverse()
        .map(([id, order]) => `
          <div style="background:white; padding:15px; margin-bottom:15px; border-radius:12px; color:#3e2723;">
            <h3>${escapeHtml(order.orderID)}</h3>
            <p><b>Nama:</b> ${escapeHtml(order.nama)}</p>
            <p><b>Alamat:</b> ${escapeHtml(order.alamat)}</p>
            <p><b>Total:</b> Rp ${rupiah(order.total)}</p>
            <p><b>Status:</b> ${escapeHtml(order.status)}</p>
            <p><b>No Antrian:</b> ${order.status === 'Sedang Diproses' ? escapeHtml(getQueueNoInBuyer(order, data)) : '-'}</p>
          </div>
        `)
        .join('');
    });
  } catch (err) {
    console.log(err);
    box.innerHTML = 'Gagal mengambil pesanan';
  }
}

// ===== expose ke inline onclick =====
window.addCart = addCart;
window.addOne = addOne;
window.removeOne = removeOne;
window.checkout = checkout;
window.confirmPayment = confirmPayment;
window.printReceipt = printReceipt;
window.loadOrders = loadOrders;

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('nav a[data-target]').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const id = a.getAttribute('data-target');
      showPage(id, a);
    });
  });

  render();
});

