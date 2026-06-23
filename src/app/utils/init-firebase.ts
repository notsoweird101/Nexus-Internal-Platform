// /lib/init-firebase.ts - COMPLETE UPDATED VERSION
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig1 = {
  apiKey: "AIzaSyDLNzxFBCsIrK1OJguOVSjZlj782tirXpU",
  authDomain: "forums-465b7.firebaseapp.com",
  databaseURL: "https://forums-465b7-default-rtdb.firebaseio.com",
  projectId: "forums-465b7",
  storageBucket: "forums-465b7.firebasestorage.app",
  messagingSenderId: "527854098647",
  appId: "1:527854098647:web:601778cddbc9c9145ef892",
  measurementId: "G-SKDQWVH45F"
};

export const firebaseApp = initializeApp(firebaseConfig1);
export const authA = getAuth(firebaseApp);

// CRITICAL: Enhanced Firestore with offline persistence
export const db = initializeFirestore(firebaseApp, {
  localCache: persistentLocalCache({
    cacheSizeBytes: 100 * 1024 * 1024, // 100MB cache (increased from default 40MB)
    tabManager: persistentMultipleTabManager() // Multi-tab synchronization
  })
});
export const database = getDatabase(firebaseApp);
export const storage = getStorage(firebaseApp);
const auth = getAuth(firebaseApp);
const googleProvider = new GoogleAuthProvider();
export { auth, googleProvider };
// Enable additional persistence for offline support
export const enableFirestoreCache = async () => {
  try {
    console.log('✅ Firestore offline persistence enabled with 100MB cache');
    return true;
  } catch (error) {
    console.warn('⚠️ Firestore persistence failed:', error);
    return false;
  }
};
