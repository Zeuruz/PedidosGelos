// RutaGo v14.1 Universal · Configuración centralizada de Firebase
// Mientras FIREBASE_ENABLED sea false, todo funciona en modo local (offline/prueba) sin errores.
// Cuando quieras conectar la nube en tiempo real, pega tus datos de Firebase aquí y cambia a true.

window.RUTAGO_FIREBASE_ENABLED = false;

window.RUTAGO_FIREBASE_CONFIG = {
  apiKey: "PEGA_AQUI_TU_API_KEY",
  authDomain: "PEGA_AQUI_TU_PROJECT_ID.firebaseapp.com",
  projectId: "PEGA_AQUI_TU_PROJECT_ID",
  storageBucket: "PEGA_AQUI_TU_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "PEGA_AQUI_TU_SENDER_ID",
  appId: "PEGA_AQUI_TU_APP_ID"
};

// Pin núcleo de base (Doña GELOS, Chihuahua)
window.DONA_GELOS_BASE = {
  name: "Doña GELOS (Base)",
  lat: 28.6330,
  lng: -106.0691,
  icon: "🏠"
};

// Helper de almacenamiento compartido en modo local / puente Firestore
window.RutaGoStore = {
  KEYS: {
    PINS: "rutago_v12_pins",
    ORDERS: "rutago_v12_orders",
    ROUTES: "rutago_v12_routes",
    HISTORY: "rutago_v14_history",
    DRIVERS: "rutago_v14_drivers",
    DRIVER: "rutago_v12_driver"
  },
  getJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  setJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  },
  haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = d => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
};
