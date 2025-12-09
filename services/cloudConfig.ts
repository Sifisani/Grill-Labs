
// services/cloudConfig.ts

// ------------------------------------------------------------------
// STEP-BY-STEP INSTRUCTIONS
// 1. Go to https://console.firebase.google.com/
// 2. Click your Project > Project Settings (Gear Icon) > General.
// 3. Scroll down to "Your apps" and look for "SDK setup and configuration".
// 4. Select "Config" option (not npm).
// 5. Copy the values from there and paste them inside the quotes below.
// ------------------------------------------------------------------

export const firebaseConfig = {
  // Paste the 'apiKey' from Firebase Console here
  apiKey: "AIzaSyDyohEcalbPYWUaC3fIGf-gZ_wNz9FpzLM", 
  
  // Paste the 'authDomain' here (usually project-id.firebaseapp.com)
  authDomain: "egrogen-grill-labs.firebaseapp.com", 
  
  // Paste the 'projectId' here (e.g., grill-labs-123)
  projectId: "egrogen-grill-labs", 
  
  // Paste the 'storageBucket' here
  storageBucket: "egrogen-grill-labs.firebasestorage.app", 
  
  // Paste the 'messagingSenderId' here
  messagingSenderId: "179743560020", 
  
  // Paste the 'appId' here
  appId: "1:179743560020:web:897bc22cb69339aa81f8c1" 
};

// This logic automatically checks if you have pasted the keys.
// If keys are missing, the app stays in "Local Mode" (LocalStorage).
// If keys are present, the app switches to "Cloud Mode" (Google Cloud).
export const isCloudConfigured = () => {
    return firebaseConfig.apiKey.length > 5 && firebaseConfig.projectId.length > 3;
};
