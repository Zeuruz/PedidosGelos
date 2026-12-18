// RutaGo v14.1 Universal · Configuración centralizada de Firebase
// Mientras FIREBASE_ENABLED sea false, todo funciona en modo local (offline/prueba) sin errores.
// Cuando quieras conectar la nube en tiempo real, pega tus datos de Firebase aquí y cambia a true.

// RutaGo v14.1 Universal · Configuración centralizada de Firebase (ACTIVADO)

window.RUTAGO_FIREBASE_ENABLED = true;

window.RUTAGO_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBIfq3A2f53P7gMnoCc4SuXpEN7adcHwOI",
  authDomain: "rutago-gelos.firebaseapp.com",
  projectId: "rutago-gelos",
  storageBucket: "rutago-gelos.firebasestorage.app",
  messagingSenderId: "99517315646",
  appId: "1:99517315646:web:38445781c60c272fa86f6f"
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
```[cite: 59]

### Qué verificar después del commit
1. Espera 1–2 minutos a que GitHub Pages publique el cambio y recarga fuerte (**`Ctrl + Shift + R`** en PC o borra `zeuruz.github.io` en Safari en iPhone).
2. En **`cliente.html`**, la etiqueta de arriba a la derecha debe cambiar automáticamente de **`v14.1 Local`** a **`Nube en vivo`**[cite: 54].

Cuando te aparezca **`Nube en vivo`**, avísame si quieres que conectemos la lectura/escritura en tiempo real de Firestore (`onSnapshot` / `setDoc`) sobre `orders`, `pins` y `history` para que los pedidos viajen al instante entre el celular del cliente, Caja y los repartidores.
