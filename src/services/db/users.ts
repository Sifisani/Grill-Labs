import { DatabaseCore } from './core';
import { COLLS } from './config';
import { User } from '../../types';
import { doc, deleteDoc } from 'firebase/firestore';

export class UsersService {
    constructor(private core: DatabaseCore) {}

    public async updateUser(uid: string, data: Partial<User>) {
        await this.core.update(COLLS.USERS, uid, data);
    }

    public async createUser(data: any, ownerId: string) {
        try {
            const response = await fetch('/api/create-user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: data.email,
                    password: data.passwordHash || data.password,
                    role: data.role,
                    ownerId: ownerId,
                    displayName: `${data.firstName || ''} ${data.lastName || ''}`.trim()
                })
            });

            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Failed to create user on server.");

            const newUser: User = {
                id: result.uid,
                email: data.email,
                firstName: data.firstName,
                lastName: data.lastName,
                role: data.role,
                permissions: data.permissions || [],
                ownerId: ownerId,
                createdAt: new Date().toISOString(),
            };
            
            await this.core.write(COLLS.USERS, newUser);
            return newUser;

        } catch (e: any) {
            console.error("Secure User Creation Failed:", e);
            throw new Error(e.message || "Failed to create user account.");
        }
    }

    public async deleteUser(uid: string) {
        const idx = this.core.cache.users.findIndex((u: any) => u.id === uid);
        if (idx !== -1) {
            this.core.cache.users.splice(idx, 1);
            if (this.core.useCloud && this.core.db) {
                await deleteDoc(doc(this.core.db, COLLS.USERS, uid));
            }
            this.core.notify();
        }
    }
}
