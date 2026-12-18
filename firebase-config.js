// RutaGo v16 · Configuración centralizada de Firebase Firestore (Doña GELOS)

window.RUTAGO_FIREBASE_ENABLED = true;

window.RUTAGO_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBIfq3A2f53P7gMnoCc4SuXpEN7adcHwOI",
  authDomain: "rutago-gelos.firebaseapp.com",
  projectId: "rutago-gelos",
  storageBucket: "rutago-gelos.firebasestorage.app",
  messagingSenderId: "99517315646",
  appId: "1:99517315646:web:38445781c60c272fa86f6f"
};

window.DONA_GELOS_BASE = {
  name: "Doña GELOS (Base)",
  lat: 28.6330,
  lng: -106.0691,
  icon: "🏠"
};

window.RutaGoStore = {
  KEYS: {
    PINS: "rutago_v12_pins",
    ORDERS: "rutago_v12_orders",
    ROUTES: "rutago_v12_routes",
    HISTORY: "rutago_v14_history",
    DRIVERS: "rutago_v14_drivers",
    DRIVER: "rutago_v12_driver"
  },
  _db: null,
  _listeners: [],
  _initPromise: null,
  getJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  setJSON(key, val, opts = {}) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
    if (!opts.skipCloud && window.RUTAGO_FIREBASE_ENABLED) {
      this.syncKeyToCloud(key, val).catch(() => {});
    }
  },
  haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = d => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },
  _loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  },
  async initCloud() {
    if (!window.RUTAGO_FIREBASE_ENABLED) return null;
    if (this._db) return this._db;
    if (this._initPromise) return this._initPromise;
    this._initPromise = (async () => {
      try {
        await this._loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
        await this._loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js");
        if (!window.firebase.apps.length) {
          window.firebase.initializeApp(window.RUTAGO_FIREBASE_CONFIG);
        }
        const db = window.firebase.firestore();
        this._db = db;
        return db;
      } catch {
        return null;
      }
    })();
    return this._initPromise;
  },
  async syncKeyToCloud(key, val) {
    const db = await this.initCloud();
    if (!db) return;
    const docMap = {
      [this.KEYS.ORDERS]: "orders",
      [this.KEYS.PINS]: "pins",
      [this.KEYS.HISTORY]: "history",
      [this.KEYS.DRIVERS]: "drivers"
    };
    const docId = docMap[key];
    if (!docId) return;
    await db.collection("rutago_gelos_state").doc(docId).set({
      items: Array.isArray(val) ? val : [],
      updatedAt: Date.now()
    }, { merge: true });
  },
  async subscribeCloud(onUpdate) {
    if (!window.RUTAGO_FIREBASE_ENABLED) return;
    const db = await this.initCloud();
    if (!db) return;
    const pairs = [
      ["orders", this.KEYS.ORDERS],
      ["pins", this.KEYS.PINS],
      ["history", this.KEYS.HISTORY],
      ["drivers", this.KEYS.DRIVERS]
    ];
    pairs.forEach(([docId, key]) => {
      const unsub = db.collection("rutago_gelos_state").doc(docId).onSnapshot((snap) => {
        if (!snap.exists) return;
        const data = snap.data() || {};
        if (!Array.isArray(data.items)) return;
        const localRaw = localStorage.getItem(key);
        const cloudRaw = JSON.stringify(data.items);
        if (localRaw !== cloudRaw) {
          try { localStorage.setItem(key, cloudRaw); } catch {}
          if (typeof onUpdate === "function") onUpdate(key, data.items);
        }
      }, () => {});
      this._listeners.push(unsub);
    });
  }
};
