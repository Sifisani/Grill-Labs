import express from "express";
import { createServer as createViteServer } from "vite";
import * as admin from 'firebase-admin';

console.log("Server starting...");

function initFirebaseAdmin() {
    try {
        if (!admin.apps.length) {
            let serviceAccount = process.env.SERVICE_ACCOUNT_JSON;
            console.log("Service Account Present:", !!serviceAccount);
            
            if (serviceAccount) {
                console.log("Service Account Length:", serviceAccount.length);
                try {
                    // Sanitize: Handle potential copy-paste issues with newlines or quotes
                    serviceAccount = serviceAccount.trim();
                    if (serviceAccount.startsWith("'") && serviceAccount.endsWith("'")) {
                        serviceAccount = serviceAccount.slice(1, -1);
                    }
                    if (serviceAccount.startsWith('"') && serviceAccount.endsWith('"')) {
                        serviceAccount = serviceAccount.slice(1, -1);
                    }

                    const credentials = JSON.parse(serviceAccount);
                    admin.initializeApp({
                        credential: admin.credential.cert(credentials)
                    });
                    console.log("Firebase Admin initialized with Service Account.");
                } catch (parseError: any) {
                    console.error("Failed to parse SERVICE_ACCOUNT_JSON:", parseError);
                    console.error("First 50 chars:", serviceAccount.substring(0, 50));
                }
            } else {
                admin.initializeApp();
                console.log("Firebase Admin initialized with Default Credentials.");
            }
        }
    } catch (e) {
        console.warn("Firebase Admin Init Warning:", e);
    }
}

async function startServer() {
  try {
      initFirebaseAdmin();

      const app = express();
      const PORT = 3000;

      app.use(express.json());

      // API routes FIRST
      app.get("/api/health", (req, res) => {
        res.json({ status: "ok", adminInitialized: !!admin.apps.length });
      });

      // CTO: Secure User Creation Endpoint
      app.post("/api/create-user", async (req, res) => {
          try {
              if (!admin.apps.length) {
                  // Try to re-init if missing
                  initFirebaseAdmin();
                  if (!admin.apps.length) {
                      return res.status(500).json({ error: "Server Error: Firebase Admin not initialized. Check SERVICE_ACCOUNT_JSON." });
                  }
              }

              const { email, password, role, ownerId, displayName } = req.body;
              
              if (!email || !password || !role || !ownerId) {
                  return res.status(400).json({ error: "Missing required fields" });
              }

              // 1. Create the user in Firebase Auth
              const userRecord = await admin.auth().createUser({
                  email,
                  password,
                  displayName,
                  emailVerified: true // Auto-verify since owner created it
              });

              // 2. Set Custom Claims (Role-Based Access Control)
              await admin.auth().setCustomUserClaims(userRecord.uid, {
                  role,
                  ownerId,
                  businessId: ownerId // Alias for clarity
              });

              console.log(`[Auth] Created user ${userRecord.uid} with role ${role}`);
              res.json({ success: true, uid: userRecord.uid });

          } catch (e: any) {
              console.error("Create User Failed:", e);
              // Return the actual error message from Firebase
              res.status(500).json({ error: e.message || "Unknown error during user creation" });
          }
      });

      // Vite middleware for development
      if (process.env.NODE_ENV !== "production") {
        console.log("Setting up Vite middleware...");
        const vite = await createViteServer({
          server: { middlewareMode: true },
          appType: "spa",
        });
        app.use(vite.middlewares);
        console.log("Vite middleware setup complete.");
      }

      app.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${PORT}`);
      });
  } catch (err) {
      console.error("Fatal Server Error:", err);
      process.exit(1);
  }
}

startServer();
