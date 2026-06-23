import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { COLLS } from './config';
import { DatabaseCore } from './core';
import { LoginResponse, User, Business, Butchery } from '../../types';
import { getDoc, doc } from 'firebase/firestore';

export class AuthService {
    constructor(private core: DatabaseCore) {}

    public async login(email: string, pass: string): Promise<LoginResponse> {
        await this.core.ensureReady();
        if (this.core.auth) {
          try {
              const cred = await signInWithEmailAndPassword(this.core.auth, email, pass);
              this.core.currentUid = cred.user.uid;
              this.core.isCloudActive = true;
              
              // We need access to the private method syncProfileAndInfra. 
              // We made it private in core. Let's cast to any or make it public in core.
              (this.core as any).syncProfileAndInfra(cred.user.uid);
              
              let user = await this.fetchUserFromCloudByUid(cred.user.uid);
              
              if (!user) {
                  const tokenResult = await cred.user.getIdTokenResult();
                  const role = tokenResult.claims.role as string;
                  const ownerId = tokenResult.claims.ownerId as string;
                  
                  if (role && ownerId) {
                      const healedUser: User = {
                          id: cred.user.uid,
                          email: cred.user.email || email,
                          firstName: cred.user.displayName?.split(' ')[0] || 'Unknown',
                          lastName: cred.user.displayName?.split(' ').slice(1).join(' ') || '',
                          role: role as any,
                          permissions: [],
                          ownerId: ownerId,
                          createdAt: new Date().toISOString()
                      };
                      try {
                          await this.core.write(COLLS.USERS, healedUser);
                          user = healedUser;
                          console.log("[CTO] Successfully healed missing user document from custom claims.");
                      } catch (healError) {
                          console.error("[CTO] Failed to heal user document:", healError);
                      }
                  }
              }
              
              return { success: true, token: btoa(cred.user.uid), user: user || undefined };
          } catch (e: any) {
              console.warn("Firebase Login Failed:", e.message);
              return { success: false, error: "Authentication failed. Please check your credentials." };
          }
        }
        return { success: false, error: "Authentication service unavailable." };
    }

    private async fetchUserFromCloudByUid(uid: string): Promise<User | null> {
        if (!this.core.useCloud || !this.core.db) return null;
        try {
            const docRef = doc(this.core.db, COLLS.USERS, uid);
            const snap = await getDoc(docRef);
            if (snap.exists()) {
                return { id: snap.id, ...snap.data() } as User;
            }
        } catch (e) {
            console.error("[fetchUserFromCloudByUid] Cloud user lookup failed:", e);
        }
        return null;
    }

    public async registerOwner(data: any): Promise<LoginResponse> {
        await this.core.ensureReady();
        const ownerId = this.core.auth?.currentUser?.uid || `owner-${Date.now()}`;
        if (this.core.useCloud && this.core.auth && data.password) {
          try {
              const cred = await createUserWithEmailAndPassword(this.core.auth, data.email, data.password);
              return await this.finalizeOwnerSetup(cred.user.uid, data);
          } catch (e: any) {
               return { success: false, error: e.message };
          }
        }
        return await this.finalizeOwnerSetup(ownerId, data);
    }

    private async finalizeOwnerSetup(uid: string, data: any): Promise<LoginResponse> {
        const user: User = {
            id: uid,
            email: data.email,
            firstName: data.firstName,
            lastName: data.lastName,
            role: 'owner',
            permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
            createdAt: new Date().toISOString(),
            ownerId: uid
        };
        
        const business: Business = {
            id: `biz-${Date.now()}`,
            name: data.businessName,
            address: data.businessAddress,
            contactNumber: data.businessPhone || '',
            ownerId: uid,
            isSetupComplete: true 
        };

        await this.core.write(COLLS.USERS, user);
        await this.core.write(COLLS.BUSINESSES, business);
        
        const butchery: Butchery = {
            id: `butchery-${Date.now()}`,
            businessId: business.id,
            name: data.primaryBranchName || 'Main Branch',
            location: business.address,
            ownerId: uid
        };
        await this.core.write(COLLS.BUTCHERIES, butchery);

        this.core.currentUid = uid;
        this.core.isSynced = true;
        this.core.notify();
        return { success: true, token: btoa(uid), user };
    }

    public async logout() { 
        this.core.cache = { users: [], businesses: [], butcheries: [], inventory: [], inventoryLogs: [], sales: [], activity: [], messages: [], masterCatalog: [], wastageLogs: [], syncQueue: [] };
        this.core.currentUid = null;
        this.core.isCloudActive = false;
        this.core.isSynced = false;
        this.core.currentOwnerId = null;
        this.core.currentRole = null;
        
        this.core.clearCloudSync();
        
        if ((this.core as any).profileUnsub) { (this.core as any).profileUnsub(); (this.core as any).profileUnsub = null; }
        if (this.core.masterCatalogUnsub) { this.core.masterCatalogUnsub(); this.core.masterCatalogUnsub = null; }
        
        localStorage.removeItem('grill_db_v2');
        localStorage.removeItem('db-sync-queue');
        this.core.notify();
        
        if (this.core.auth) {
            try { await signOut(this.core.auth); } catch(e) {}
        }
    }
}
