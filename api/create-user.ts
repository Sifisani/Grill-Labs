import * as admin from 'firebase-admin';
import type { VercelRequest, VercelResponse } from '@vercel/node';

function initFirebaseAdmin() {
    try {
        if (!admin.apps.length) {
            let serviceAccount = process.env.SERVICE_ACCOUNT_JSON;
            
            if (serviceAccount) {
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
    // Only allow POST requests
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
        initFirebaseAdmin();

        if (!admin.apps.length) {
            return res.status(500).json({ error: "Server Error: Firebase Admin not initialized. Check SERVICE_ACCOUNT_JSON." });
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
        return res.status(200).json({ success: true, uid: userRecord.uid });

    } catch (e: any) {
        console.error("Create User Failed:", e);
        // Return the actual error message from Firebase
        return res.status(500).json({ error: e.message || "Unknown error during user creation" });
    }
}
