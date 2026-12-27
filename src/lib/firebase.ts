import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  // Keep the canonical Firebase Auth helper domain for popup sign-in.
  // Custom-domain redirect auth requires extra OAuth redirect URI configuration
  // and is more fragile across browser privacy/storage policies.
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "millionsnest.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "millionsnest",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "millionsnest.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Initialize Firebase only if API key is provided and looks somewhat valid
const isValidApiKey = firebaseConfig.apiKey && firebaseConfig.apiKey !== 'your_api_key' && firebaseConfig.apiKey !== 'undefined';
export const app = isValidApiKey ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null as any;
export const db = app ? getFirestore(app) : null as any;
export const googleProvider = app ? new GoogleAuthProvider() : null as any;

// Emuladores locais só para QA: nunca definidos no build de produção.
if (app && import.meta.env.VITE_FIREBASE_EMULATOR === '1') {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, 'localhost', 8180);
}
