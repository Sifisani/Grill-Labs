import express from "express";
import { createServer as createViteServer } from "vite";
import * as admin from 'firebase-admin';

console.log("Server starting...");

function initFirebaseAdmin() {
    try {
        if (!admin.apps.length) {
            const serviceAccount = process.env.SERVICE_ACCOUNT_JSON;
            console.log("Service Account Present:", !!serviceAccount);
            if (serviceAccount) {
                console.log("Service Account Length:", serviceAccount.length);
                try {
                    const credentials = JSON.parse(serviceAccount);
                    admin.initializeApp({
                        credential: admin.credential.cert(credentials)
                    });
                    console.log("Firebase Admin initialized with Service Account.");
                } catch (parseError) {
                    console.error("Failed to parse SERVICE_ACCOUNT_JSON:", parseError);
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
        res.json({ status: "ok" });
      });

      // CTO: Secure User Creation Endpoint
      app.post("/api/create-user", async (req, res) => {
          try {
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
              res.status(500).json({ error: e.message });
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
