// services/cloudConfig.ts

// ------------------------------------------------------------------
// STEP-BY-STEP INSTRUCTIONS
// 1. Go to https://console.firebase.google.com/
// 2. Click your Project > Project Settings (Gear Icon) > General.
// 3. Scroll down to "Your apps" and look for "SDK setup and configuration".
// 4. Select "Config" option (not npm).
// 5. Copy the values from there and paste them inside the quotes below OR set them as Environment Variables in Vercel.
// ------------------------------------------------------------------

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDyohEcalbPYWUaC3fIGf-gZ_wNz9FpzLM", 
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "egrogen-grill-labs.firebaseapp.com", 
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "egrogen-grill-labs", 
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "egrogen-grill-labs.firebasestorage.app", 
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "179743560020", 
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:179743560020:web:897bc22cb69339aa81f8c1" 
};

// This logic automatically checks if keys are present.
// If keys are missing, the app stays in "Local Mode" (LocalStorage).
// If keys are present, the app switches to "Cloud Mode" (Google Cloud).
export const isCloudConfigured = () => {
    // Basic validation to ensure we don't try to initialize with empty strings
    return firebaseConfig.apiKey && firebaseConfig.apiKey.length > 5 && 
           firebaseConfig.projectId && firebaseConfig.projectId.length > 3;
};