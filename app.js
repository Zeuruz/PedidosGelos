const $ = id => document.getElementById(id);
const store = window.RutaGoStore;
let selectedIds = new Set();
let currentDriver = localStorage.getItem(store.KEYS.DRIVER) || "Principal";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 2800);
}

function setDriver(name) {
  currentDriver = name;
  localStorage.setItem(store.KEYS.DRIVER, name);
  $("driverName").textContent = name;
  $("drvMain").classList.toggle("active", name === "Principal");
  $("drvAdrian").classList.toggle("active", name === "Adrián");
  renderAll();
}

$("drvMain").addEventListener("click", () => setDriver("Principal"));
$("drvAdrian").addEventListener("click", () => setDriver("Adrián"));

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    ["tabQueue", "tabRoute", "tabAccounts"].forEach(id => $(id).classList.toggle("hidden", id !== btn.dataset.tab));
  });
});

$("btnWifiSync").addEventListener("click", () => {
  const orders = store.getJSON(store.KEYS.ORDERS, []);
  const pending = orders.filter(o => o.status === "nuevo" || o.status === "rotulado").length;
  toast(pending > 0 ? `Wi-Fi sync: ${pending} pedidos en Doña GELOS` : "Todo actualizado (sin datos usados)");
  renderAll();
});

function renderQueue() {
  const orders = store.getJSON(store.KEYS.ORDERS, [])
    .filter(o => o.status === "nuevo" || o.status === "rotulado")
    .sort((a, b) => a.createdAt - b.createdAt);
  const el = $("queueList");
  if (orders.length === 0) {
    el.innerHTML = `<div class="sub">No hay pedidos pendientes en Doña GELOS.</div>`;
    return;
  }
  el.innerHTML = orders.map(o => `
    <div class="order-card ${selectedIds.has(o.id) ? 'selected' : ''}" onclick="toggleSelect('${o.id}')">
      <div class="order-head">
        <span class="order-title">${selectedIds.has(o.id) ? '☑️' : '⬜'} ${o.businessName}</span>
        <span class="pill ${o.status==='rotulado'?'ok':'warn'}">${o.status.toUpperCase()}</span>
      </div>
      <div class="order-meta">
        Para: <strong>${o.recipientName}</strong> · $${o.amount || 0} · ${o.payMethod.toUpperCase()}
        ${o.tip > 0 ? ` · Propina: $${o.tip}` : ''}
        ${o.note ? `<br/>📝 ${o.note}` : ''}
      </div>
      ${o.pendingNote ? `<div class="pending-glow">⚠️ PENDIENTE: ${o.pendingNote}</div>` : ''}
    </div>
  `).join("");
}

window.toggleSelect = (id) => {
  if (selectedIds.has(id)) selectedIds.delete(id);
  else selectedIds.add(id);
  renderQueue();
};

$("btnStartRoute").addEventListener("click", () => {
  if (selectedIds.size === 0) {
    toast("Selecciona al menos un pedido primero.");
    return;
  }
  const orders = store.getJSON(store.KEYS.ORDERS, []);
  orders.forEach(o => {
    if (selectedIds.has(o.id)) {
      o.status = "en_ruta";
      o.driver = currentDriver;
    }
  });
  store.setJSON(store.KEYS.ORDERS, orders);
  selectedIds.clear();
  toast("Ruta iniciada");
  document.querySelector('[data-tab="tabRoute"]').click();
  renderAll();
});

function renderRoute() {
  const orders = store.getJSON(store.KEYS.ORDERS, [])
    .filter(o => o.status === "en_ruta" && o.driver === currentDriver);
  const el = $("routeList");
  if (orders.length === 0) {
    el.innerHTML = `<div class="sub">No tienes pedidos activos en ruta.</div>`;
    return;
  }
  el.innerHTML = orders.map(o => {
    const isMixed = o.payMethod === "mixto";
    return `
    <div class="order-card">
      <div class="order-head">
        <span class="order-title">🏢 ${o.businessName}</span>
        <span class="pill">$${o.amount || 0}</span>
      </div>
      <div class="order-meta">
        Para: <strong>${o.recipientName}</strong> · ${o.payMethod.toUpperCase()}${o.tip > 0 ? ` · Propina: $${o.tip}` : ''}
        ${o.note ? `<br/>📝 ${o.note}` : ''}
      </div>
      ${o.pendingNote ? `<div class="pending-glow">⚠️ PENDIENTE: ${o.pendingNote}</div>` : ''}

      <label class="fld-label" style="margin-top:8px;">Pago real al entregar:</label>
      <select id="paySel_${o.id}" onchange="onRoutePayChange('${o.id}', this.value)">
        <option value="efectivo" ${o.payMethod==='efectivo'?'selected':''}>💵 Efectivo</option>
        <option value="terminal" ${o.payMethod==='terminal'?'selected':''}>💳 Tarjeta / Terminal</option>
        <option value="transferencia" ${o.payMethod==='transferencia'?'selected':''}>📲 Transferencia</option>
        <option value="mixto" ${o.payMethod==='mixto'?'selected':''}>🔀 Mixto (desglosar)</option>
      </select>

      <div id="mixBox_${o.id}" class="${isMixed ? '' : 'hidden'}" style="margin-top:8px;">
        <div class="grid-2" style="gap:6px;">
          <input type="number" id="mixCash_${o.id}" inputmode="decimal" placeholder="Efectivo $" value="${o.payBreakdown?.efectivo || ''}" />
          <input type="number" id="mixTerm_${o.id}" inputmode="decimal" placeholder="Tarjeta $" value="${o.payBreakdown?.terminal || ''}" />
        </div>
        <input type="number" id="mixTrans_${o.id}" inputmode="decimal" placeholder="Transferencia $ (opcional)" style="margin-top:6px;" value="${o.payBreakdown?.transferencia || ''}" />
      </div>

      <div class="grid-2" style="margin-top:8px;">
        <a class="btn btn-ghost btn-sm" style="width:100%;text-decoration:none;" target="_blank" href="https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}&travelmode=driving">🗺️ Abrir Maps</a>
        <button class="btn btn-ok btn-sm" style="width:100%;" onclick="markDelivered('${o.id}')">✅ Entregar</button>
      </div>
    </div>`;
  }).join("");
}

window.onRoutePayChange = (id, val) => {
  const mixBox = $(`mixBox_${id}`);
  if (mixBox) mixBox.classList.toggle("hidden", val !== "mixto");
  const orders = store.getJSON(store.KEYS.ORDERS, []);
  const idx = orders.findIndex(o => o.id === id);
  if (idx >= 0) {
    orders[idx].payMethod = val;
    store.setJSON(store.KEYS.ORDERS, orders);
  }
};

window.markDelivered = (id) => {
  const orders = store.getJSON(store.KEYS.ORDERS, []);
  const idx = orders.findIndex(o => o.id === id);
  if (idx >= 0) {
    const o = orders[idx];
    const sel = $(`paySel_${id}`);
    if (sel) o.payMethod = sel.value;

    if (o.payMethod === "mixto") {
      const cash = Number($(`mixCash_${id}`)?.value || 0);
      const term = Number($(`mixTerm_${id}`)?.value || 0);
      const trans = Number($(`mixTrans_${id}`)?.value || 0);
      const sum = cash + term + trans;
      const expected = Number(o.amount || 0);
      if (expected > 0 && Math.abs(sum - expected) > 0.01) {
        const diff = expected - sum;
        const msg = diff > 0
          ? `Descuadre: faltan $${diff.toFixed(2)} para completar los $${expected.toFixed(2)} del pedido.`
          : `Descuadre: sobran $${Math.abs(diff).toFixed(2)} respecto a los $${expected.toFixed(2)} del pedido.`;
        toast(msg);
        return;
      }
      o.payBreakdown = { efectivo: cash, terminal: term, transferencia: trans };
    } else {
      delete o.payBreakdown;
    }

    o.status = "entregado";
    store.setJSON(store.KEYS.ORDERS, orders);
    toast("Entrega confirmada y registrada en Cuentas");
    renderAll();
  }
};

$("btnFinishRoute").addEventListener("click", () => {
  if (!confirm("¿Seguro que quieres cerrar la vuelta actual en Doña GELOS?")) return;
  if (!confirm("Doble verificación: ¿confirmas que ya revisaste tus entregas?")) return;
  toast("Vuelta cerrada en Doña GELOS");
  document.querySelector('[data-tab="tabAccounts"]').click();
  renderAll();
});

function renderAccounts() {
  const delivered = store.getJSON(store.KEYS.ORDERS, [])
    .filter(o => o.status === "entregado" && o.driver === currentDriver);
  let cash = 0, term = 0, trans = 0, mixedUnassigned = 0, tips = 0;
  delivered.forEach(o => {
    const a = Number(o.amount || 0);
    tips += Number(o.tip || 0);
    if (o.payMethod === "efectivo") cash += a;
    else if (o.payMethod === "terminal") term += a;
    else if (o.payMethod === "transferencia") trans += a;
    else if (o.payMethod === "mixto") {
      if (o.payBreakdown) {
        cash += Number(o.payBreakdown.efectivo || 0);
        term += Number(o.payBreakdown.terminal || 0);
        trans += Number(o.payBreakdown.transferencia || 0);
      } else {
        mixedUnassigned += a;
      }
    }
  });
  const total = cash + term + trans + mixedUnassigned;
  $("accountsSummary").innerHTML = `
    Entregados: <strong>${delivered.length}</strong><br/>
    💵 Efectivo: <strong>$${cash}</strong><br/>
    💳 Tarjeta/Terminal: <strong>$${term}</strong><br/>
    📲 Transferencia: <strong>$${trans}</strong><br/>
    ${mixedUnassigned > 0 ? `🔀 Mixto sin desglosar: <strong>$${mixedUnassigned}</strong><br/>` : ''}
    📊 Total pedidos: <strong>$${total}</strong><br/>
    ⭐ Propinas (aparte): <strong>$${tips}</strong>
  `;
}

function renderAll() {
  renderQueue();
  renderRoute();
  renderAccounts();
}

setDriver(currentDriver);
