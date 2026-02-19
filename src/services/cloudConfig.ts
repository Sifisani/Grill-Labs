// services/cloudConfig.ts

// ------------------------------------------------------------------
// STEP-BY-STEP INSTRUCTIONS
// 1. Go to https://console.firebase.google.com/
// 2. Click your Project > Project Settings (Gear Icon) > General.
// 3. Scroll down to "Your apps" and look for "SDK setup and configuration".
// 4. Select "Config" option (not npm).
// 5. Copy the values from there and paste them inside the quotes below OR set them as Environment Variables in Vercel.
// ------------------------------------------------------------------

// Helper to check for Environment Variables (Vite or Standard)
const getEnv = (keys: string[], fallback: string) => {
  try {
    // 1. Check Vite (import.meta.env) - This is the standard for Vite apps
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      for (const key of keys) {
        // @ts-ignore
        if (import.meta.env[key]) return import.meta.env[key];
      }
    }
    
    // 2. Check standard process.env (Vercel/Node)
    // We strictly check typeof process to avoid "ReferenceError: process is not defined" in browsers
    // @ts-ignore
    if (typeof process !== 'undefined' && process && process.env) {
      for (const key of keys) {
        // @ts-ignore
        if (process.env[key]) return process.env[key];
      }
    }
  } catch (e) {
    // Ignore errors in restricted environments
    console.warn("Environment variable access failed:", e);
  }
  return fallback;
};

export const firebaseConfig = {
  // We now check VITE_ first (standard for this project), then REACT_APP_ (legacy), then hardcoded fallback.
  
  apiKey: getEnv(["VITE_FIREBASE_API_KEY", "REACT_APP_FIREBASE_API_KEY"], "AIzaSyDyohEcalbPYWUaC3fIGf-gZ_wNz9FpzLM"), 
  
  authDomain: getEnv(["VITE_FIREBASE_AUTH_DOMAIN", "REACT_APP_FIREBASE_AUTH_DOMAIN"], "egrogen-grill-labs.firebaseapp.com"), 
  
  projectId: getEnv(["VITE_FIREBASE_PROJECT_ID", "REACT_APP_FIREBASE_PROJECT_ID"], "egrogen-grill-labs"), 
  
  storageBucket: getEnv(["VITE_FIREBASE_STORAGE_BUCKET", "REACT_APP_FIREBASE_STORAGE_BUCKET"], "egrogen-grill-labs.firebasestorage.app"), 
  
  messagingSenderId: getEnv(["VITE_FIREBASE_MESSAGING_SENDER_ID", "REACT_APP_FIREBASE_MESSAGING_SENDER_ID"], "179743560020"), 
  
  appId: getEnv(["VITE_FIREBASE_APP_ID", "REACT_APP_FIREBASE_APP_ID"], "1:179743560020:web:897bc22cb69339aa81f8c1") 
};

// This logic automatically checks if keys are present.
// If keys are missing, the app stays in "Local Mode" (LocalStorage).
// If keys are present, the app switches to "Cloud Mode" (Google Cloud).
export const isCloudConfigured = () => {
    // Basic validation to ensure we don't try to initialize with empty strings
    return firebaseConfig.apiKey && firebaseConfig.apiKey.length > 5 && 
           firebaseConfig.projectId && firebaseConfig.projectId.length > 3;
};