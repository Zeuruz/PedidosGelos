const $ = id => document.getElementById(id);
const store = window.RutaGoStore;
let selectedIds = new Set();

function getDrivers() {
  const list = store.getJSON(store.KEYS.DRIVERS, ["Carlos", "Adrián"]);
  return Array.isArray(list) && list.length ? list : ["Carlos", "Adrián"];
}

let currentDriver = localStorage.getItem(store.KEYS.DRIVER) || getDrivers()[0];
if (!getDrivers().includes(currentDriver)) currentDriver = getDrivers()[0];

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 2800);
}

function dateKey(ts) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fmtTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}

function fmtDateTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleString("es-MX", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

function fmtLongDate(key) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("es-MX", { weekday: "long", day: "2-digit", month: "short", year: "numeric" });
}
function updateLiveClock() {
  const el = $("liveClock");
  if (!el) return;
  const now = new Date();
  const dStr = now.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit" });
  const tStr = now.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  el.textContent = `🕒 ${dStr} · ${tStr}`;
}
setInterval(updateLiveClock, 1000);
updateLiveClock();

function renderDrivers() {
  const drivers = getDrivers();
  const wrap = $("driversList");
  wrap.innerHTML = drivers.map(name =>
    `<button type="button" class="seg-btn ${name === currentDriver ? 'active' : ''}" onclick="setDriver('${name.replace(/'/g, "\'")}')">👤 ${name}</button>`
  ).join("") + `<button type="button" class="seg-btn" onclick="addDriver()">➕ Repartidor</button>`;

  const sel = $("histDriverFilter");
  const prev = sel.value || "todos";
  sel.innerHTML = `<option value="todos">👤 Todos</option>` +
    drivers.map(d => `<option value="${d}">${d}</option>`).join("");
  if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
}

window.setDriver = (name) => {
  currentDriver = name;
  localStorage.setItem(store.KEYS.DRIVER, name);
  $("driverName").textContent = name;
  renderDrivers();
  renderAll();
};

window.addDriver = () => {
  const name = prompt("Nombre del nuevo repartidor:");
  if (!name || !name.trim()) return;
  const clean = name.trim();
  const drivers = getDrivers();
  if (!drivers.includes(clean)) {
    drivers.push(clean);
    store.setJSON(store.KEYS.DRIVERS, drivers);
  }
  setDriver(clean);
  toast("Repartidor agregado: " + clean);
};

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    ["tabQueue", "tabRoute", "tabAccounts", "tabHistory"].forEach(id =>
      $(id).classList.toggle("hidden", id !== btn.dataset.tab)
    );
    if (btn.dataset.tab === "tabHistory") renderHistory();
  });
});

$("btnWifiSync").addEventListener("click", () => {
  const orders = store.getJSON(store.KEYS.ORDERS, []);
  const pending = orders.filter(o => o.status === "nuevo" || o.status === "rotulado").length;
  toast(pending > 0 ? `Wi-Fi sync: ${pending} pedidos en Doña GELOS` : "Todo actualizado (sin datos usados)");
  renderAll();
});

window.moveOrderToHistory = (ev, id) => {
  ev.stopPropagation();
  const orders = store.getJSON(store.KEYS.ORDERS, []);
  const target = orders.find(o => o.id === id);
  if (!target) return;
  const remaining = orders.filter(o => o.id !== id);
  const hist = store.getJSON(store.KEYS.HISTORY, []);
  const ts = Date.now();
  hist.push({
    ...target,
    status: "archivado",
    driver: target.driver || currentDriver,
    archivedAt: ts,
    deliveredAt: target.deliveredAt || ts,
    dateStr: dateKey(target.createdAt || ts)
  });
  store.setJSON(store.KEYS.HISTORY, hist);
  store.setJSON(store.KEYS.ORDERS, remaining);
  selectedIds.delete(id);
  toast("Pedido movido al Historial");
  renderAll();
};

function renderQueue() {
  const today = dateKey(Date.now());
  const allOrders = store.getJSON(store.KEYS.ORDERS, []);
  const orders = allOrders
    .filter(o => {
      if (!(o.status === "nuevo" || o.status === "rotulado")) return false;
      const d = dateKey(o.createdAt || Date.now());
      return d === today || o.status === "rotulado";
    })
    .sort((a, b) => a.createdAt - b.createdAt);
  const el = $("queueList");
  if (orders.length === 0) {
    el.innerHTML = `<div class="sub">No hay pedidos pendientes hoy en Doña GELOS.</div>`;
    return;
  }
  el.innerHTML = orders.map(o => `
    <div class="order-card ${selectedIds.has(o.id) ? 'selected' : ''}" onclick="toggleSelect('${o.id}')">
      <div class="order-head">
        <span class="order-title">${selectedIds.has(o.id) ? '☑️' : '⬜'} ${o.businessName}</span>
        <span class="pill ${o.status==='rotulado'?'ok':'warn'}">${o.status.toUpperCase()}</span>
      </div>
      <div class="order-meta">
        🕒 <strong>${fmtTime(o.createdAt)}</strong> · Para: <strong>${o.recipientName}</strong> · $${o.amount || 0} · ${o.payMethod.toUpperCase()}
        ${o.tip > 0 ? ` · Propina: $${o.tip}` : ''}
        ${o.note ? `<br/>📝 ${o.note}` : ''}
      </div>
      ${o.pendingNote ? `<div class="pending-glow">⚠️ PENDIENTE: ${o.pendingNote}</div>` : ''}
      <div style="margin-top:8px;display:flex;justify-content:flex-end;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="moveOrderToHistory(event, '${o.id}')">📁 Pasar a Historial</button>
      </div>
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
        🕒 <strong>${fmtTime(o.createdAt)}</strong> · Para: <strong>${o.recipientName}</strong> · ${o.payMethod.toUpperCase()}${o.tip > 0 ? ` · Propina: $${o.tip}` : ''}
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

      <div class="grid-2" style="margin-top:8px;align-items:center;">
        <a class="btn btn-ghost btn-sm" style="width:100%;text-decoration:none;" target="_blank" href="https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}&travelmode=driving">🗺️ Abrir Maps</a>
        <div class="slide-track ok-track" data-slide-action="deliver" data-order-id="${o.id}">
          <div class="slide-fill"></div>
          <span class="slide-label">Desliza para entregar →</span>
          <div class="slide-thumb">✅</div>
        </div>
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
        toast(diff > 0
          ? `Descuadre: faltan $${diff.toFixed(2)} para completar los $${expected.toFixed(2)}.`
          : `Descuadre: sobran $${Math.abs(diff).toFixed(2)} respecto a los $${expected.toFixed(2)}.`);
        return;
      }
      o.payBreakdown = { efectivo: cash, terminal: term, transferencia: trans };
    } else {
      delete o.payBreakdown;
    }

    o.status = "entregado";
    o.deliveredAt = Date.now();
    store.setJSON(store.KEYS.ORDERS, orders);
    toast("Entrega confirmada y registrada en Cuentas");
    renderAll();
  }
};

$("btnFinishRoute").addEventListener("click", () => {
  if (!confirm("¿Seguro que quieres cerrar la vuelta actual en Doña GELOS?")) return;
  if (!confirm("Doble verificación: se archivarán tus entregas en Historial y tu cuenta quedará en cero.")) return;

  const orders = store.getJSON(store.KEYS.ORDERS, []);
  const toArchive = orders.filter(o => o.status === "entregado" && o.driver === currentDriver);
  const remaining = orders.filter(o => !(o.status === "entregado" && o.driver === currentDriver));

  if (toArchive.length > 0) {
    const hist = store.getJSON(store.KEYS.HISTORY, []);
    const closedAt = Date.now();
    toArchive.forEach(o => {
      hist.push({
        ...o,
        archivedAt: closedAt,
        dateStr: dateKey(o.deliveredAt || o.createdAt || closedAt)
      });
    });
    store.setJSON(store.KEYS.HISTORY, hist);
    store.setJSON(store.KEYS.ORDERS, remaining);
    toast(`Vuelta cerrada: ${toArchive.length} entregas archivadas en Historial`);
  } else {
    toast("No había entregas marcadas para archivar");
  }

  document.querySelector('[data-tab="tabHistory"]').click();
  renderAll();
});

$("btnClearTests").addEventListener("click", () => {
  if (!confirm("¿Borrar todos los pedidos de prueba actuales?")) return;
  if (!confirm("Doble verificación: esto limpia Cola, Mi Ruta y Cuentas. Tus pines y repartidores se conservan.")) return;
  store.setJSON(store.KEYS.ORDERS, []);
  selectedIds.clear();
  toast("Pedidos de prueba eliminados");
  renderAll();
});

function sumOrders(list) {
  let cash = 0, term = 0, trans = 0, mixedUnassigned = 0, tips = 0;
  list.forEach(o => {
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
  return { cash, term, trans, mixedUnassigned, tips, total: cash + term + trans + mixedUnassigned };
}

function renderAccounts() {
  const delivered = store.getJSON(store.KEYS.ORDERS, [])
    .filter(o => o.status === "entregado" && o.driver === currentDriver);
  const s = sumOrders(delivered);
  $("accountsSummary").innerHTML = `
    Entregados (sin archivar): <strong>${delivered.length}</strong><br/>
    💵 Efectivo: <strong>$${s.cash}</strong><br/>
    💳 Tarjeta/Terminal: <strong>$${s.term}</strong><br/>
    📲 Transferencia: <strong>$${s.trans}</strong><br/>
    ${s.mixedUnassigned > 0 ? `🔀 Mixto sin desglosar: <strong>$${s.mixedUnassigned}</strong><br/>` : ''}
    📊 Total pedidos: <strong>$${s.total}</strong><br/>
    ⭐ Propinas (aparte): <strong>$${s.tips}</strong>
  `;
}

function getFilteredHistory() {
  const hist = store.getJSON(store.KEYS.HISTORY, []);
  const dateF = $("histDateFilter").value;
  const drvF = $("histDriverFilter").value;
  const today = dateKey(Date.now());
  const yest = dateKey(Date.now() - 86400000);

  return hist.filter(o => {
    const d = o.dateStr || dateKey(o.deliveredAt || o.createdAt || Date.now());
    if (dateF === "hoy" && d !== today) return false;
    if (dateF === "ayer" && d !== yest) return false;
    if (drvF !== "todos" && o.driver !== drvF) return false;
    return true;
  }).sort((a, b) => (b.deliveredAt || b.createdAt) - (a.deliveredAt || a.createdAt));
}

function renderHistory() {
  const list = getFilteredHistory();
  const s = sumOrders(list);
  const activeDriverFilter = $("histDriverFilter").value;
  $("historySummary").innerHTML =
    `Entregas: <strong>${list.length}</strong> · 💵 $${s.cash} · 💳 $${s.term} · 📲 $${s.trans} · Total: <strong>$${s.total}</strong> · ⭐ Propinas: $${s.tips}` +
    (activeDriverFilter !== "todos" ? `<br/>👤 Vista filtrada: <strong>${activeDriverFilter}</strong> (los pedidos de otros repartidores no se muestran aquí).` : '');

  const wrap = $("historyList");
  if (list.length === 0) {
    wrap.innerHTML = `<div class="sub">No hay entregas archivadas para este filtro.</div>`;
    return;
  }

  const byDay = {};
  list.forEach(o => {
    const dKey = o.dateStr || dateKey(o.deliveredAt || o.createdAt || Date.now());
    if (!byDay[dKey]) byDay[dKey] = [];
    byDay[dKey].push(o);
  });

  const dayKeys = Object.keys(byDay).sort((a, b) => b.localeCompare(a));
  wrap.innerHTML = dayKeys.map(dKey => {
    const dayItems = byDay[dKey];
    const daySum = sumOrders(dayItems);
    const byDriver = {};
    dayItems.forEach(o => {
      const drv = o.driver || "Sin asignar";
      if (!byDriver[drv]) byDriver[drv] = [];
      byDriver[drv].push(o);
    });
    const driverBlocks = Object.keys(byDriver).sort().map(drv => {
      const items = byDriver[drv];
      const dSum = sumOrders(items);
      const cards = items.map(o => `
        <div class="order-card done">
          <div class="order-head">
            <span class="order-title">🏢 ${o.businessName}</span>
            <span class="pill ok">$${o.amount || 0}</span>
          </div>
          <div class="order-meta">
            👤 <strong>${drv}</strong> · Para: ${o.recipientName}<br/>
            🕒 ${fmtDateTime(o.deliveredAt || o.createdAt)} · ${o.payMethod.toUpperCase()}
            ${o.tip > 0 ? ` · Propina: $${o.tip}` : ''}
            ${o.note ? `<br/>📝 ${o.note}` : ''}
          </div>
        </div>
      `).join("");
      return `<div class="hist-driver-sub">👤 ${drv} · ${items.length} pedidos · $${dSum.total}</div>` + cards;
    }).join("");

    return `
      <div class="hist-day-group">
        <div class="hist-day-header">
          <span>📅 ${fmtLongDate(dKey)}</span>
          <span class="pill ok">${dayItems.length} · $${daySum.total}</span>
        </div>
        ${driverBlocks}
      </div>
    `;
  }).join("");
}

function executeHistoryDelete(resetFn) {
  const dateF = $("histDateFilter").value;
  const drvF = $("histDriverFilter").value;
  const today = dateKey(Date.now());
  const yest = dateKey(Date.now() - 86400000);

  let scopeLabel = "todo el historial";
  if (dateF === "hoy") scopeLabel = "el historial de hoy";
  else if (dateF === "ayer") scopeLabel = "el historial de ayer";
  if (drvF !== "todos") scopeLabel += ` de ${drvF}`;

  if (!confirm(`¿Estás seguro que quieres eliminar ${scopeLabel}? (Tip: exporta CSV antes si necesitas respaldo)`)) {
    if (typeof resetFn === "function") resetFn();
    return;
  }

  const hist = store.getJSON(store.KEYS.HISTORY, []);
  const remaining = hist.filter(o => {
    const d = o.dateStr || dateKey(o.deliveredAt || o.createdAt || Date.now());
    const matchDate = dateF === "todos" || (dateF === "hoy" && d === today) || (dateF === "ayer" && d === yest);
    const matchDriver = drvF === "todos" || o.driver === drvF;
    return !(matchDate && matchDriver);
  });

  store.setJSON(store.KEYS.HISTORY, remaining);
  toast(`Eliminado: ${scopeLabel}`);
  renderHistory();
  if (typeof resetFn === "function") resetFn();
}

$("btnClearHistory")?.addEventListener("click", () => executeHistoryDelete());

$("histDateFilter").addEventListener("change", renderHistory);
$("histDriverFilter").addEventListener("change", renderHistory);

$("btnExportCSV").addEventListener("click", () => {
  const list = getFilteredHistory();
  if (list.length === 0) {
    toast("No hay datos para exportar en este filtro.");
    return;
  }
  const headers = ["Fecha", "Repartidor", "Negocio", "Cliente", "Monto", "MetodoPago", "Efectivo", "Tarjeta", "Transferencia", "Propina", "Nota", "Pendiente"];
  const rows = list.map(o => {
    const cash = o.payMethod === "efectivo" ? o.amount : (o.payBreakdown?.efectivo || 0);
    const term = o.payMethod === "terminal" ? o.amount : (o.payBreakdown?.terminal || 0);
    const trans = o.payMethod === "transferencia" ? o.amount : (o.payBreakdown?.transferencia || 0);
    return [
      fmtDateTime(o.deliveredAt || o.createdAt),
      o.driver || "",
      o.businessName || "",
      o.recipientName || "",
      o.amount || 0,
      o.payMethod || "",
      cash, term, trans,
      o.tip || 0,
      (o.note || "").replace(/"/g, '""'),
      (o.pendingNote || "").replace(/"/g, '""')
    ].map(v => `"${v}"`).join(",");
  });
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `rutago-reporte-${$("histDateFilter").value}-${dateKey(Date.now())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast("Reporte CSV exportado");
});


function initSlideControls(root = document) {
  root.querySelectorAll(".slide-track[data-slide-action]").forEach(track => {
    if (track.dataset.bound === "1") return;
    track.dataset.bound = "1";
    const thumb = track.querySelector(".slide-thumb");
    const fill = track.querySelector(".slide-fill");
    const label = track.querySelector(".slide-label");
    const origLabel = label.textContent;
    let dragging = false;
    let startX = 0;
    let currentX = 0;
    let fired = false;

    const getMax = () => Math.max(10, track.clientWidth - thumb.offsetWidth - 6);

    const setPos = (px) => {
      const max = getMax();
      const clamped = Math.max(0, Math.min(px, max));
      thumb.style.transform = `translateX(${clamped}px)`;
      fill.style.width = `${((clamped + thumb.offsetWidth) / track.clientWidth) * 100}%`;
      return clamped >= max * 0.78;
    };

    const resetPos = () => {
      thumb.style.transition = "transform 0.18s ease";
      fill.style.transition = "width 0.18s ease";
      thumb.style.transform = "translateX(0px)";
      fill.style.width = "0%";
      label.textContent = origLabel;
      setTimeout(() => {
        thumb.style.transition = "";
        fill.style.transition = "";
      }, 200);
    };

    const onStart = (e) => {
      if (fired) return;
      dragging = true;
      thumb.classList.add("dragging");
      const pt = e.touches ? e.touches[0] : e;
      startX = pt.clientX - currentX;
    };

    const onMove = (e) => {
      if (!dragging || fired) return;
      if (e.cancelable) e.preventDefault();
      const pt = e.touches ? e.touches[0] : e;
      currentX = pt.clientX - startX;
      const ready = setPos(currentX);
      label.textContent = ready ? "¡Suelta para confirmar!" : origLabel;
    };

    const onEnd = () => {
      if (!dragging || fired) return;
      dragging = false;
      thumb.classList.remove("dragging");
      const max = getMax();
      if (currentX >= max * 0.78) {
        fired = true;
        setPos(max);
        label.textContent = "Confirmado ✓";
        const action = track.dataset.slideAction;
        const id = track.dataset.orderId;
        setTimeout(() => {
          if (action === "deliver") window.markDelivered(id);
          else if (action === "history") window.moveOrderToHistory({ stopPropagation: () => {} }, id);
          else if (action === "delete-history") {
            fired = false;
            executeHistoryDelete(() => {
              currentX = 0;
              resetPos();
            });
          }
        }, 120);
      } else {
        currentX = 0;
        resetPos();
      }
    };

    thumb.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    thumb.addEventListener("mousedown", onStart);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
  });
}

function renderAll() {
  renderDrivers();
  renderQueue();
  renderRoute();
  renderAccounts();
  renderHistory();
  initSlideControls();
}

renderDrivers();
$("driverName").textContent = currentDriver;
store.subscribeCloud(renderAll);
renderAll();
