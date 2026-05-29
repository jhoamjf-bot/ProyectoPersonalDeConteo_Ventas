/* =============================================
   PASTELERÍA - REGISTRO DE VENTAS
   app.js - Lógica principal + Pagos por cuotas
   ============================================= */

const STORAGE_KEY = 'pasteleria_orders';
const PAYMENTS_KEY = 'pasteleria_payments';

// ── Estado ───────────────────────────────────
let orders   = [];
let payments = {}; // { "NombreCliente": [{ id, amount, date, note }] }
let nextId   = 1;
let nextPayId = 1;

// ── Inicialización ───────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  renderAll();

  ['clientName', 'productName', 'quantity', 'price', 'notes'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', e => {
      if (e.key === 'Enter') addOrder();
    });
  });
});

// ── CRUD Órdenes ─────────────────────────────

function addOrder() {
  const clientName  = document.getElementById('clientName').value.trim();
  const productName = document.getElementById('productName').value.trim();
  const quantity    = parseFloat(document.getElementById('quantity').value) || 1;
  const price       = parseFloat(document.getElementById('price').value);
  const notes       = document.getElementById('notes').value.trim();

  if (!clientName) { shakeInput('clientName'); showToast('⚠️ Escribe el nombre del cliente', 'warning'); return; }
  if (!productName) { shakeInput('productName'); showToast('⚠️ Escribe el tipo de pastel o comida', 'warning'); return; }
  if (!price || price <= 0) { shakeInput('price'); showToast('⚠️ Ingresa un precio válido', 'warning'); return; }

  const order = {
    id: nextId++,
    clientName,
    productName,
    quantity:  Math.max(1, Math.round(quantity)),
    price:     parseFloat(price.toFixed(2)),
    subtotal:  parseFloat((quantity * price).toFixed(2)),
    notes,
    createdAt: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
  };

  orders.push(order);
  autoSave();
  renderAll();
  clearForm();
  showToast(`✅ "${productName}" agregado para ${clientName}`, 'success');
  document.getElementById('clientName').focus();
}

function deleteOrder(id) {
  orders = orders.filter(o => o.id !== id);
  autoSave();
  renderAll();
  showToast('🗑️ Orden eliminada', '');
}

// ── Pagos por cuotas ─────────────────────────

function addPayment(clientName) {
  const inputEl = document.getElementById('pay-input-' + cssId(clientName));
  const noteEl  = document.getElementById('pay-note-' + cssId(clientName));
  if (!inputEl) return;

  const amount = parseFloat(inputEl.value);
  const note   = noteEl ? noteEl.value.trim() : '';

  if (!amount || amount <= 0) {
    inputEl.focus();
    showToast('⚠️ Ingresa un monto válido', 'warning');
    return;
  }

  // Calcular deuda actual
  const clientTotal   = getClientTotal(clientName);
  const clientPaid    = getClientPaid(clientName);
  const remaining     = parseFloat((clientTotal - clientPaid).toFixed(2));

  if (amount > remaining + 0.001) {
    showToast(`⚠️ El pago ($${amount}) supera lo que debe (${formatCurrency(remaining)})`, 'warning');
    return;
  }

  if (!payments[clientName]) payments[clientName] = [];
  payments[clientName].push({
    id:     nextPayId++,
    amount: parseFloat(amount.toFixed(2)),
    note:   note || '',
    date:   new Date().toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  });

  inputEl.value = '';
  if (noteEl) noteEl.value = '';

  autoSave();
  renderAll();
  showToast(`💵 Pago de ${formatCurrency(amount)} registrado para ${clientName}`, 'success');
}

function deletePayment(clientName, payId) {
  if (!payments[clientName]) return;
  payments[clientName] = payments[clientName].filter(p => p.id !== payId);
  autoSave();
  renderAll();
  showToast('🗑️ Pago eliminado', '');
}

function getClientTotal(clientName) {
  return orders
    .filter(o => o.clientName === clientName)
    .reduce((sum, o) => sum + o.subtotal, 0);
}

function getClientPaid(clientName) {
  if (!payments[clientName]) return 0;
  return payments[clientName].reduce((sum, p) => sum + p.amount, 0);
}

// ── Render ────────────────────────────────────

function renderAll() {
  renderTable();
  renderClientSummaries();
  renderTotal();
}

function renderTable() {
  const tbody        = document.getElementById('ordersBody');
  const emptyState   = document.getElementById('emptyState');
  const tableWrapper = document.getElementById('tableWrapper');

  if (orders.length === 0) {
    emptyState.style.display   = 'block';
    tableWrapper.style.display = 'none';
    return;
  }
  emptyState.style.display   = 'none';
  tableWrapper.style.display = 'block';

  tbody.innerHTML = orders.map((o, i) => `
    <tr>
      <td class="td-num">${i + 1}</td>
      <td class="td-name">${escapeHtml(o.clientName)}</td>
      <td class="td-prod">${escapeHtml(o.productName)}</td>
      <td class="td-qty">${o.quantity}</td>
      <td class="td-price">${formatCurrency(o.price)}</td>
      <td class="td-sub">${formatCurrency(o.subtotal)}</td>
      <td class="td-notes">${o.notes ? escapeHtml(o.notes) : '<span style="opacity:.4">—</span>'}</td>
      <td class="td-action">
        <button class="btn btn-delete-row" onclick="deleteOrder(${o.id})" title="Eliminar">✕</button>
      </td>
    </tr>
  `).join('');
}

function renderClientSummaries() {
  const section   = document.getElementById('summarySection');
  const container = document.getElementById('clientSummaries');

  if (orders.length === 0) { section.style.display = 'none'; return; }
  section.style.display = 'block';

  // Agrupar por cliente
  const clients = {};
  orders.forEach(o => {
    if (!clients[o.clientName]) clients[o.clientName] = { total: 0, items: [] };
    clients[o.clientName].total += o.subtotal;
    clients[o.clientName].items.push(o);
  });

  container.innerHTML = Object.entries(clients).map(([name, data]) => {
    const paid      = getClientPaid(name);
    const remaining = parseFloat((data.total - paid).toFixed(2));
    const paidPct   = data.total > 0 ? Math.min(100, (paid / data.total) * 100) : 0;
    const isPaidOff = remaining <= 0.001;
    const cid       = cssId(name);
    const clientPayments = payments[name] || [];

    return `
    <div class="client-card ${isPaidOff ? 'paid-off' : ''}">

      <!-- Nombre -->
      <div class="client-card-name">
        ${isPaidOff ? '✅' : '👤'} ${escapeHtml(name)}
        ${isPaidOff ? '<span class="badge-paid">¡Pagado!</span>' : ''}
      </div>

      <!-- Lista de productos -->
      <ul class="client-items">
        ${data.items.map(item => `
          <li>
            <span>${item.quantity > 1 ? `${item.quantity}× ` : ''}${escapeHtml(item.productName)}</span>
            <span class="item-sub">${formatCurrency(item.subtotal)}</span>
          </li>
        `).join('')}
      </ul>

      <!-- Barra de progreso de pago -->
      <div class="pay-progress-wrap">
        <div class="pay-progress-bar">
          <div class="pay-progress-fill ${isPaidOff ? 'full' : ''}" style="width:${paidPct.toFixed(1)}%"></div>
        </div>
        <span class="pay-progress-pct">${paidPct.toFixed(0)}%</span>
      </div>

      <!-- Totales -->
      <div class="client-totals-row">
        <div class="ct-box ct-total">
          <span class="ct-label">Total</span>
          <span class="ct-val">${formatCurrency(data.total)}</span>
        </div>
        <div class="ct-box ct-paid">
          <span class="ct-label">Pagado</span>
          <span class="ct-val">${formatCurrency(paid)}</span>
        </div>
        <div class="ct-box ct-remaining ${isPaidOff ? 'zero' : ''}">
          <span class="ct-label">Resta</span>
          <span class="ct-val">${isPaidOff ? '🎉 $0.00' : formatCurrency(remaining)}</span>
        </div>
      </div>

      <!-- Historial de pagos -->
      ${clientPayments.length > 0 ? `
        <div class="pay-history">
          <div class="pay-history-title">💳 Pagos realizados</div>
          ${clientPayments.map(p => `
            <div class="pay-history-item">
              <div class="phi-left">
                <span class="phi-amount">${formatCurrency(p.amount)}</span>
                ${p.note ? `<span class="phi-note">${escapeHtml(p.note)}</span>` : ''}
              </div>
              <div class="phi-right">
                <span class="phi-date">${p.date}</span>
                <button class="btn btn-delete-pay" onclick="deletePayment('${escapeJs(name)}', ${p.id})" title="Eliminar pago">✕</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <!-- Formulario de pago -->
      ${!isPaidOff ? `
        <div class="pay-form">
          <div class="pay-form-title">💵 Registrar pago</div>
          <div class="pay-inputs">
            <input type="number" id="pay-input-${cid}" placeholder="Monto $" min="0.01" step="0.01" class="pay-amount-input"
              onkeydown="if(event.key==='Enter') addPayment('${escapeJs(name)}')" />
            <input type="text" id="pay-note-${cid}" placeholder="Nota (opcional)" class="pay-note-input"
              onkeydown="if(event.key==='Enter') addPayment('${escapeJs(name)}')" />
            <button class="btn btn-pay" onclick="addPayment('${escapeJs(name)}')">Registrar</button>
          </div>
        </div>
      ` : ''}

    </div>
    `;
  }).join('');
}

function renderTotal() {
  const section  = document.getElementById('totalSection');
  const amountEl = document.getElementById('totalAmount');
  const countEl  = document.getElementById('totalCount');
  const paidEl   = document.getElementById('totalPaid');
  const pendEl   = document.getElementById('totalPending');

  if (orders.length === 0) { section.style.display = 'none'; return; }
  section.style.display = 'block';

  const total   = orders.reduce((sum, o) => sum + o.subtotal, 0);
  const allPaid = Object.keys(payments).reduce((sum, name) => sum + getClientPaid(name), 0);
  const pending = parseFloat((total - allPaid).toFixed(2));

  amountEl.textContent = formatCurrency(total);
  countEl.textContent  = `${orders.length} ${orders.length === 1 ? 'orden' : 'órdenes'}`;
  if (paidEl)  paidEl.textContent  = formatCurrency(allPaid);
  if (pendEl)  pendEl.textContent  = formatCurrency(pending);
}

// ── Formulario ────────────────────────────────

function clearForm() {
  document.getElementById('productName').value = '';
  document.getElementById('quantity').value    = '1';
  document.getElementById('price').value       = '';
  document.getElementById('notes').value       = '';
}

function shakeInput(id) {
  const el = document.getElementById(id);
  el.style.animation = 'none';
  el.offsetHeight;
  el.style.animation = 'shake 0.35s ease';
  el.focus();
}

// ── Guardar / Cargar / Borrar ─────────────────

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY,  JSON.stringify({ orders, nextId }));
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify({ payments, nextPayId }));
    showToast('💾 Datos guardados correctamente', 'success');
  } catch (e) {
    showToast('❌ Error al guardar', 'error');
  }
}

function autoSave() {
  try {
    localStorage.setItem(STORAGE_KEY,  JSON.stringify({ orders, nextId }));
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify({ payments, nextPayId }));
  } catch (e) {}
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) { const d = JSON.parse(raw); orders = d.orders || []; nextId = d.nextId || (orders.length + 1); }
  } catch (e) { orders = []; nextId = 1; }

  try {
    const raw = localStorage.getItem(PAYMENTS_KEY);
    if (raw) { const d = JSON.parse(raw); payments = d.payments || {}; nextPayId = d.nextPayId || 1; }
  } catch (e) { payments = {}; nextPayId = 1; }
}

function confirmClear() {
  if (orders.length === 0) { showToast('ℹ️ No hay órdenes que borrar', 'warning'); return; }
  document.getElementById('modalOverlay').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modalOverlay').style.display = 'none';
}

function clearAll() {
  orders = []; nextId = 1;
  payments = {}; nextPayId = 1;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(PAYMENTS_KEY);
  closeModal();
  renderAll();
  showToast('🧹 Lista borrada', '');
}

document.addEventListener('click', e => {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
});

// ── Utilidades ────────────────────────────────

function formatCurrency(value) {
  return '$' + value.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

function escapeJs(str) {
  return str.replace(/'/g, "\\'").replace(/\\/g, '\\\\');
}

function cssId(str) {
  return str.replace(/[^a-zA-Z0-9]/g, '_');
}

let toastTimer;
function showToast(message, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className   = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20%     { transform: translateX(-6px); }
    40%     { transform: translateX(6px); }
    60%     { transform: translateX(-4px); }
    80%     { transform: translateX(4px); }
  }
`;
document.head.appendChild(shakeStyle);