import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { authDomainFor } from './authDomain'
import { startAppCheck } from './appCheck'

// Firebase config — these are client-side keys, NOT secrets. The Firebase web
// API key is a public project identifier that ships in every Firebase web app's
// bundle; access is secured by Firebase Security Rules and authorised domains,
// not by keeping this value hidden. We keep a hardcoded fallback so the app
// always boots even when VITE_FIREBASE_API_KEY isn't present at build time
// (Vite inlines env vars at build time, so a missing var = blank-page crash).
// IMPORTANT: Set Firestore region to australia-southeast1 (Sydney)
// when creating the database in Firebase Console.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyADQoAyU3qwAls2bUW6rfE1csZa0Ud6EKE',
  authDomain: authDomainFor(typeof window !== 'undefined' ? window.location.hostname : '', import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'uil4b-357c5',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'uil4b-357c5.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '30029260768',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:30029260768:web:1125a25d6a19765180ad85',
}

const app = initializeApp(firebaseConfig)
// App Check tokens ride on Auth requests once this resolves; see appCheck.js.
export const appCheckReady = startAppCheck(app)
export const auth = getAuth(app)

// Google OAuth client ID (public, not secret). Used for both the Firebase
// popup flow and Google Identity Services One Tap. Must also be registered in
// Firebase Console → Authentication → Sign-in method → Google → Web SDK config.
export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '30029260768-7vestvvslbrqt1tbdbvi9poa8fgn7gqp.apps.googleusercontent.com'

export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })
export const db = getFirestore(app)
// Firebase Storage — used for community-prompt media so uploads aren't capped
// by Firestore's ~1MB document limit. storageBucket is set in firebaseConfig.
// Callers must degrade gracefully if Storage isn't enabled yet (see mediaUpload.js).
export const storage = getStorage(app)
export default app
