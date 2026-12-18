import * as admin from 'firebase-admin';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { initAdmin, createUserHandler } from './_userAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }
    if (!initAdmin(admin)) {
        return res.status(500).json({ error: 'Server Error: Firebase Admin not initialized. Check SERVICE_ACCOUNT_JSON.' });
    }
    const result = await createUserHandler(admin, req.body, req.headers.authorization);
    return res.status(result.status).json(result.body);
}
