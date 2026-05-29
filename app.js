/* =============================================
   PASTELERÍA - REGISTRO DE VENTAS
   app.js - Lógica principal
   ============================================= */

const STORAGE_KEY = 'pasteleria_orders';

// ── Estado ───────────────────────────────────
let orders = [];
let nextId  = 1;

// ── Inicialización ───────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  renderAll();

  // Enter en cualquier campo agrega la orden
  ['clientName', 'productName', 'quantity', 'price', 'notes'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', e => {
      if (e.key === 'Enter') addOrder();
    });
  });
});

// ── CRUD Principal ───────────────────────────

function addOrder() {
  const clientName  = document.getElementById('clientName').value.trim();
  const productName = document.getElementById('productName').value.trim();
  const quantity    = parseFloat(document.getElementById('quantity').value) || 1;
  const price       = parseFloat(document.getElementById('price').value);
  const notes       = document.getElementById('notes').value.trim();

  // Validaciones
  if (!clientName) {
    shakeInput('clientName');
    showToast('⚠️ Escribe el nombre del cliente', 'warning');
    return;
  }
  if (!productName) {
    shakeInput('productName');
    showToast('⚠️ Escribe el tipo de pastel o comida', 'warning');
    return;
  }
  if (!price || price <= 0) {
    shakeInput('price');
    showToast('⚠️ Ingresa un precio válido', 'warning');
    return;
  }

  const order = {
    id:        nextId++,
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

// ── Render ────────────────────────────────────

function renderAll() {
  renderTable();
  renderClientSummaries();
  renderTotal();
}

function renderTable() {
  const tbody      = document.getElementById('ordersBody');
  const emptyState = document.getElementById('emptyState');
  const tableWrapper = document.getElementById('tableWrapper');

  if (orders.length === 0) {
    emptyState.style.display  = 'block';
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
  const section    = document.getElementById('summarySection');
  const container  = document.getElementById('clientSummaries');

  if (orders.length === 0) {
    section.style.display = 'none';
    return;
  }
  section.style.display = 'block';

  // Agrupar por cliente
  const clients = {};
  orders.forEach(o => {
    if (!clients[o.clientName]) {
      clients[o.clientName] = { total: 0, items: [] };
    }
    clients[o.clientName].total  += o.subtotal;
    clients[o.clientName].items.push(o);
  });

  container.innerHTML = Object.entries(clients).map(([name, data]) => `
    <div class="client-card">
      <div class="client-card-name">👤 ${escapeHtml(name)}</div>
      <ul class="client-items">
        ${data.items.map(item => `
          <li>
            <span>${item.quantity > 1 ? `${item.quantity}× ` : ''}${escapeHtml(item.productName)}</span>
            <span class="item-sub">${formatCurrency(item.subtotal)}</span>
          </li>
        `).join('')}
      </ul>
      <div class="client-total">
        <span class="client-total-label">Total de ${escapeHtml(name).split(' ')[0]}</span>
        <span class="client-total-amount">${formatCurrency(data.total)}</span>
      </div>
    </div>
  `).join('');
}

function renderTotal() {
  const section      = document.getElementById('totalSection');
  const amountEl     = document.getElementById('totalAmount');
  const countEl      = document.getElementById('totalCount');

  if (orders.length === 0) {
    section.style.display = 'none';
    return;
  }
  section.style.display = 'block';

  const total = orders.reduce((sum, o) => sum + o.subtotal, 0);
  amountEl.textContent = formatCurrency(total);
  countEl.textContent  = `${orders.length} ${orders.length === 1 ? 'orden' : 'órdenes'}`;
}

// ── Formulario ────────────────────────────────

function clearForm() {
  document.getElementById('productName').value = '';
  document.getElementById('quantity').value    = '1';
  document.getElementById('price').value       = '';
  document.getElementById('notes').value       = '';
  // Mantener el nombre del cliente para agilizar múltiples órdenes del mismo
}

function shakeInput(id) {
  const el = document.getElementById(id);
  el.style.animation = 'none';
  el.offsetHeight; // reflow
  el.style.animation = 'shake 0.35s ease';
  el.focus();
}

// ── Guardar / Cargar / Borrar ─────────────────

function saveData() {
  try {
    const data = { orders, nextId };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    showToast('💾 Datos guardados correctamente', 'success');
  } catch (e) {
    showToast('❌ Error al guardar', 'error');
  }
}

function autoSave() {
  try {
    const data = { orders, nextId };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    // Silencioso en auto-guardado
  }
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      orders = data.orders || [];
      nextId = data.nextId  || (orders.length + 1);
    }
  } catch (e) {
    orders = [];
    nextId = 1;
  }
}

function confirmClear() {
  if (orders.length === 0) {
    showToast('ℹ️ No hay órdenes que borrar', 'warning');
    return;
  }
  document.getElementById('modalOverlay').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modalOverlay').style.display = 'none';
}

function clearAll() {
  orders = [];
  nextId = 1;
  localStorage.removeItem(STORAGE_KEY);
  closeModal();
  renderAll();
  showToast('🧹 Lista borrada', '');
}

// Cerrar modal al hacer clic fuera
document.addEventListener('click', e => {
  const overlay = document.getElementById('modalOverlay');
  if (e.target === overlay) closeModal();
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

let toastTimer;
function showToast(message, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className   = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// ── Animación de sacudida (CSS dinámica) ──────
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