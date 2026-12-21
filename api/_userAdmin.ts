/**
 * Shared, security-critical user management logic.
 * Used by BOTH the Vercel functions (api/*.ts) and the dev server (server.ts) so the rules are identical.
 * Every request must carry the caller's Firebase ID token (Authorization: Bearer <token>).
 * Only an owner (for their own business) or the developer may create or manage staff.
 * Passwords are only ever sent to Firebase Auth - they are never written to the database.
 */

import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export const ADMIN_EMAIL = 'sifisani@gmail.com';
export const MANAGEABLE_ROLES = ['manager', 'staff', 'cashier'];
export const ALLOWED_PERMISSIONS = [
    'inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'
];

export interface ApiResult { status: number; body: Record<string, any>; }

const fail = (status: number, error: string): ApiResult => ({ status, body: { error } });

/** Short, safe label for an error (never the full message), so problems can be diagnosed from the screen. */
const errCode = (e: any): string => String(e?.code ?? e?.name ?? 'unknown').slice(0, 60);

/** Handlers never throw: any unexpected crash becomes a readable JSON error instead of a bare 500. */
async function guard(fn: () => Promise<ApiResult>): Promise<ApiResult> {
    try {
        return await fn();
    } catch (e) {
        console.error('Unexpected error in user API:', e);
        return fail(500, `Unexpected server error (${errCode(e)}).`);
    }
}

/**
 * Starts the Firebase Admin SDK (once) and returns the two services the handlers need,
 * or null if it could not start. Uses the modular imports, which work in ESM on Vercel
 * (the old `import * as admin` form gives `admin.apps === undefined` there and crashes).
 */
export function initAdmin(): { auth: () => any; firestore: () => any } | null {
    try {
        if (!getApps().length) {
            let serviceAccount = process.env.SERVICE_ACCOUNT_JSON;
            if (serviceAccount) {
                serviceAccount = serviceAccount.trim();
                if (serviceAccount.startsWith("'") && serviceAccount.endsWith("'")) serviceAccount = serviceAccount.slice(1, -1);
                if (serviceAccount.startsWith('"') && serviceAccount.endsWith('"')) serviceAccount = serviceAccount.slice(1, -1);
                initializeApp({ credential: cert(JSON.parse(serviceAccount)) });
            } else {
                initializeApp();
            }
        }
    } catch (e) {
        console.error('Firebase Admin init failed:', e);
    }
    if (!getApps().length) return null;
    return { auth: () => getAuth(), firestore: () => getFirestore() };
}

interface Caller { uid: string; role: string; tenantOwnerId: string; businessId: string; }

/** Verifies the token and returns who is calling, or an error result. */
async function authenticate(admin: any, authHeader: string | undefined, bodyOwnerId?: string): Promise<Caller | ApiResult> {
    const match = /^Bearer (.+)$/.exec(authHeader || '');
    if (!match) return fail(401, 'Please sign in again.');

    let decoded: any;
    try {
        decoded = await admin.auth().verifyIdToken(match[1]);
    } catch {
        return fail(401, 'Your session has expired. Please sign in again.');
    }

    let snap: any;
    try {
        snap = await admin.firestore().collection('users').doc(decoded.uid).get();
    } catch (e) {
        console.error('Could not read caller profile:', e);
        return fail(500, `Could not read your profile from the database (${errCode(e)}).`);
    }
    if (!snap.exists) return fail(403, 'Your account profile was not found.');
    const profile = snap.data() || {};

    const ownsOwnBusiness = (profile.ownerId || decoded.uid) === decoded.uid;

    if (profile.role === 'owner' && ownsOwnBusiness) {
        return { uid: decoded.uid, role: 'owner', tenantOwnerId: decoded.uid, businessId: profile.businessId || '' };
    }

    if (profile.role === 'developer') {
        // The developer account usually owns its own business too: no ownerId (or its own id) means "my business".
        if (ownsOwnBusiness && (!bodyOwnerId || bodyOwnerId === decoded.uid)) {
            return { uid: decoded.uid, role: 'developer', tenantOwnerId: decoded.uid, businessId: profile.businessId || '' };
        }
        // Otherwise the developer is acting on another business and must name its owner.
        if (!bodyOwnerId || typeof bodyOwnerId !== 'string') return fail(400, 'ownerId is required.');
        const ownerSnap = await admin.firestore().collection('users').doc(bodyOwnerId).get();
        const ownerProfile = ownerSnap.exists ? ownerSnap.data() : null;
        if (!ownerProfile || ownerProfile.role !== 'owner') return fail(400, 'That owner account does not exist.');
        return { uid: decoded.uid, role: 'developer', tenantOwnerId: bodyOwnerId, businessId: ownerProfile.businessId || '' };
    }

    return fail(403, 'Only the business owner can manage users.');
}

const isResult = (v: any): v is ApiResult => v && typeof v.status === 'number' && v.body;

const str = (v: any, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function validateNewUser(body: any):
    { ok: true; value: { email: string; password: string; role: string; firstName: string; lastName: string; permissions: string[]; butcheryId: string } } |
    { ok: false; error: string } {
    const email = str(body?.email, 100).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
    if (email === ADMIN_EMAIL) return { ok: false, error: 'This email address cannot be used.' };

    const password = typeof body?.password === 'string' ? body.password : '';
    if (password.length < 8 || password.length > 100) return { ok: false, error: 'Password must be at least 8 characters.' };

    const role = body?.role;
    if (!MANAGEABLE_ROLES.includes(role)) return { ok: false, error: 'Invalid role.' };

    const perms = Array.isArray(body?.permissions) ? body.permissions : [];
    if (!perms.every((p: any) => ALLOWED_PERMISSIONS.includes(p))) return { ok: false, error: 'Invalid permission.' };

    return {
        ok: true,
        value: {
            email, password, role,
            firstName: str(body?.firstName, 50),
            lastName: str(body?.lastName, 50),
            permissions: Array.from(new Set<string>(perms)),
            butcheryId: str(body?.butcheryId, 100)
        }
    };
}

/** POST /api/create-user */
export function createUserHandler(admin: any, body: any, authHeader: string | undefined): Promise<ApiResult> {
    return guard(() => createUserInner(admin, body, authHeader));
}

async function createUserInner(admin: any, body: any, authHeader: string | undefined): Promise<ApiResult> {
    const caller = await authenticate(admin, authHeader, body?.ownerId);
    if (isResult(caller)) return caller;

    const v = validateNewUser(body);
    if (!v.ok) return fail(400, v.error);
    const u = v.value;

    let uid: string;
    try {
        const displayName = `${u.firstName} ${u.lastName}`.trim() || undefined;
        const record = await admin.auth().createUser({ email: u.email, password: u.password, displayName, emailVerified: true });
        uid = record.uid;
    } catch (e: any) {
        if (e?.code === 'auth/email-already-exists') return fail(409, 'A user with this email address already exists.');
        if (e?.code === 'auth/invalid-password' || e?.code === 'auth/invalid-email') return fail(400, 'Invalid email or password.');
        console.error('createUser failed:', e);
        return fail(500, `Could not create the login account (${errCode(e)}).`);
    }

    try {
        await admin.auth().setCustomUserClaims(uid, { role: u.role, ownerId: caller.tenantOwnerId, businessId: caller.businessId || caller.tenantOwnerId });
        const now = new Date().toISOString();
        const profile: Record<string, any> = {
            id: uid,
            email: u.email,
            firstName: u.firstName,
            lastName: u.lastName,
            name: `${u.firstName} ${u.lastName}`.trim() || u.email,
            role: u.role,
            permissions: u.permissions,
            ownerId: caller.tenantOwnerId,
            businessId: caller.businessId,
            createdAt: now
        };
        if (u.butcheryId) profile.butcheryId = u.butcheryId;
        await admin.firestore().collection('users').doc(uid).set(profile);
    } catch (e: any) {
        console.error('Profile creation failed, rolling back login account:', e);
        try { await admin.auth().deleteUser(uid); } catch { /* best effort */ }
        return fail(500, `Could not save the user profile (${errCode(e)}).`);
    }

    return { status: 200, body: { success: true, uid } };
}

/** POST /api/manage-user   { action: 'delete' | 'setPassword', uid, password? } */
export function manageUserHandler(admin: any, body: any, authHeader: string | undefined): Promise<ApiResult> {
    return guard(() => manageUserInner(admin, body, authHeader));
}

async function manageUserInner(admin: any, body: any, authHeader: string | undefined): Promise<ApiResult> {
    const caller = await authenticate(admin, authHeader, body?.ownerId);
    if (isResult(caller)) return caller;

    const uid = typeof body?.uid === 'string' ? body.uid : '';
    const action = body?.action;
    if (!uid || !['delete', 'setPassword'].includes(action)) return fail(400, 'Invalid request.');
    if (uid === caller.uid) return fail(400, 'You cannot change your own account here.');

    const ref = admin.firestore().collection('users').doc(uid);
    const snap = await ref.get();
    const target = snap.exists ? snap.data() : null;
    // Must belong to THIS business and must be a staff-level account (never an owner or developer).
    if (!target || target.ownerId !== caller.tenantOwnerId || !MANAGEABLE_ROLES.includes(target.role)) {
        return fail(404, 'User not found.');
    }

    if (action === 'delete') {
        try { await admin.auth().deleteUser(uid); }
        catch (e: any) { if (e?.code !== 'auth/user-not-found') { console.error('deleteUser failed:', e); return fail(500, `Could not delete the user (${errCode(e)}).`); } }
        await ref.delete();
        return { status: 200, body: { success: true } };
    }

    const password = typeof body?.password === 'string' ? body.password : '';
    if (password.length < 8 || password.length > 100) return fail(400, 'Password must be at least 8 characters.');
    try {
        await admin.auth().updateUser(uid, { password });
        await admin.auth().revokeRefreshTokens(uid);
    } catch (e: any) {
        if (e?.code === 'auth/user-not-found') return fail(409, 'This user has no login account. Delete them and add them again.');
        console.error('updateUser failed:', e);
        return fail(500, `Could not change the password (${errCode(e)}).`);
    }
    return { status: 200, body: { success: true } };
}
