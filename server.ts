import express from "express";
import path from "path";
import admin from 'firebase-admin';
import { createUserHandler, manageUserHandler } from './api/_userAdmin.ts';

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
      const PORT = Number(process.env.PORT) || 3000;

      app.use(express.json());

      // API routes FIRST
      app.get("/api/health", (req, res) => {
        res.json({ status: "ok", adminInitialized: !!admin.apps.length });
      });

      // Secure user management: every call must carry the caller's Firebase ID token.
      app.post("/api/create-user", async (req, res) => {
          if (!admin.apps.length) initFirebaseAdmin();
          if (!admin.apps.length) {
              return res.status(500).json({ error: "Server Error: Firebase Admin not initialized. Check SERVICE_ACCOUNT_JSON." });
          }
          const result = await createUserHandler(admin, req.body, req.headers.authorization);
          res.status(result.status).json(result.body);
      });

      app.post("/api/manage-user", async (req, res) => {
          if (!admin.apps.length) initFirebaseAdmin();
          if (!admin.apps.length) {
              return res.status(500).json({ error: "Server Error: Firebase Admin not initialized. Check SERVICE_ACCOUNT_JSON." });
          }
          const result = await manageUserHandler(admin, req.body, req.headers.authorization);
          res.status(result.status).json(result.body);
      });

      // Vite middleware for development; static dist serving in production
      if (process.env.NODE_ENV !== "production") {
        console.log("Setting up Vite middleware...");
        const { createServer: createViteServer } = await import("vite");
        const vite = await createViteServer({
          server: { middlewareMode: true },
          appType: "spa",
        });
        app.use(vite.middlewares);
        console.log("Vite middleware setup complete.");
      } else {
        const distDir = path.resolve(process.cwd(), "dist");
        app.use(express.static(distDir));
        app.use((_req, res) => {
          res.sendFile(path.join(distDir, "index.html"));
        });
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
