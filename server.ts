import express from "express";
import { createServer as createViteServer } from "vite";
import * as admin from 'firebase-admin';

// CTO: Initialize Firebase Admin SDK for secure backend operations
// We use a service account or default credentials if available
if (!admin.apps.length) {
    try {
        // In this environment, we might not have a service account file.
        // We will try to initialize with default credentials or mock for dev if needed.
        // For the preview environment, we rely on the environment variables if provided,
        // or we might need to skip if credentials aren't available.
        // However, to make this work for the user, we need the SERVICE_ACCOUNT.
        
        // If SERVICE_ACCOUNT_JSON env var is present (best practice for this env)
        if (process.env.SERVICE_ACCOUNT_JSON) {
            admin.initializeApp({
                credential: admin.credential.cert(JSON.parse(process.env.SERVICE_ACCOUNT_JSON))
            });
            console.log("Firebase Admin initialized with Service Account.");
        } else {
            // Fallback: Try default (might work on Google Cloud Run)
            admin.initializeApp();
            console.log("Firebase Admin initialized with Default Credentials.");
        }
    } catch (e) {
        console.warn("Firebase Admin Init Warning:", e);
    }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // CTO: Secure User Creation Endpoint
  // This replaces the "Hybrid" logic with real Firebase Auth creation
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
          // This embeds the role and ownerId into the user's Auth Token!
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
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
