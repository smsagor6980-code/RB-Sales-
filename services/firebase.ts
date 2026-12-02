import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { 
  getFirestore, 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager,
  memoryLocalCache
} from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getDatabase } from "firebase/database";
import firebaseConfig from "../firebase-applet-config.json";

// Initialize Firebase safely
let app: any;
try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
} catch (e) {
  console.error("Firebase App initialization failed, retrying:", e);
  app = initializeApp(firebaseConfig);
}

export const auth = getAuth(app);

const canUseIndexedDb = () => {
  try {
    return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
  } catch (e) {
    return false;
  }
};

// Initialize Firestore safely with persistent local cache fallback to memory cache & auto-detect long polling
let firestoreDb: any = null;
try {
  const customDbId = firebaseConfig && firebaseConfig.firestoreDatabaseId ? firebaseConfig.firestoreDatabaseId : undefined;
  const firestoreSettings = {
    experimentalAutoDetectLongPolling: true,
    localCache: canUseIndexedDb()
      ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      : memoryLocalCache()
  };

  if (customDbId) {
    try {
      firestoreDb = initializeFirestore(app, firestoreSettings, customDbId);
    } catch (initErr) {
      try {
        firestoreDb = initializeFirestore(app, { experimentalAutoDetectLongPolling: true, localCache: memoryLocalCache() }, customDbId);
      } catch (memErr) {
        firestoreDb = getFirestore(app, customDbId);
      }
    }
  } else {
    try {
      firestoreDb = initializeFirestore(app, firestoreSettings);
    } catch (initErr) {
      try {
        firestoreDb = initializeFirestore(app, { experimentalAutoDetectLongPolling: true, localCache: memoryLocalCache() });
      } catch (memErr) {
        firestoreDb = getFirestore(app);
      }
    }
  }
} catch (e) {
  console.warn("Firestore custom initialization warning, falling back to standard getFirestore:", e);
  try {
    if (firebaseConfig && firebaseConfig.firestoreDatabaseId) {
      firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    } else {
      firestoreDb = getFirestore(app);
    }
  } catch (err2) {
    console.error("Default Firestore initialization failed too:", err2);
  }
}

export const db = firestoreDb;

let rtdbInstance: any = null;
try {
  if (firebaseConfig?.databaseURL) {
    rtdbInstance = getDatabase(app);
  }
} catch (e) {
  console.warn("Realtime Database unavailable:", e);
}
export const rtdb = rtdbInstance;

let storageInstance: any = null;
try {
  storageInstance = getStorage(app);
  storageInstance.maxOperationRetryTime = 3000;
  storageInstance.maxUploadRetryTime = 3000;
} catch (e) {
  console.warn("Firebase Storage unavailable:", e);
}
export const storage = storageInstance;

export default app;

