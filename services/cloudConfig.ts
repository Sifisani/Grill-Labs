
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
const getEnv = (key: string, fallback: string) => {
  try {
    // Check for standard process.env (Create React App / Next.js / Vercel)
    // We check typeof process first to avoid ReferenceErrors in strict browser environments
    // @ts-ignore
    if (typeof process !== 'undefined' && process && process.env && process.env[key]) {
      // @ts-ignore
      return process.env[key];
    }
    // Check for Vite (import.meta.env)
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      // @ts-ignore
      return import.meta.env[key];
    }
  } catch (e) {
    // Ignore errors in restricted environments
    console.warn("Environment variable access failed:", e);
  }
  return fallback;
};

export const firebaseConfig = {
  // We check for environment variables first, then fall back to hardcoded strings.
  // In Vercel, add variables with the prefix REACT_APP_ or VITE_ depending on your build tool.
  
  apiKey: getEnv("REACT_APP_FIREBASE_API_KEY", "AIzaSyDyohEcalbPYWUaC3fIGf-gZ_wNz9FpzLM"), 
  
  authDomain: getEnv("REACT_APP_FIREBASE_AUTH_DOMAIN", "egrogen-grill-labs.firebaseapp.com"), 
  
  projectId: getEnv("REACT_APP_FIREBASE_PROJECT_ID", "egrogen-grill-labs"), 
  
  storageBucket: getEnv("REACT_APP_FIREBASE_STORAGE_BUCKET", "egrogen-grill-labs.firebasestorage.app"), 
  
  messagingSenderId: getEnv("REACT_APP_FIREBASE_MESSAGING_SENDER_ID", "179743560020"), 
  
  appId: getEnv("REACT_APP_FIREBASE_APP_ID", "1:179743560020:web:897bc22cb69339aa81f8c1") 
};

// This logic automatically checks if keys are present.
// If keys are missing, the app stays in "Local Mode" (LocalStorage).
// If keys are present, the app switches to "Cloud Mode" (Google Cloud).
export const isCloudConfigured = () => {
    // Basic validation to ensure we don't try to initialize with empty strings
    return firebaseConfig.apiKey && firebaseConfig.apiKey.length > 5 && 
           firebaseConfig.projectId && firebaseConfig.projectId.length > 3;
};
