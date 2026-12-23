import { create } from 'zustand';
import { User, LoginResponse, TradingHourConfig, CostingMethod, RegisterData } from '@core/domain/types';
import { db } from '@infra/db';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  
  // Actions
  init: () => void;
  login: (email: string, pass: string) => Promise<LoginResponse>;
  register: (data: RegisterData) => Promise<LoginResponse>;
  forgotPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  completeSetup: (bizId: string, data: { butcheryName: string, costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,

  init: () => {
    // 1. Subscribe to DB changes first to ensure we catch updates
    const unsubscribe = db.subscribe(() => {
      const currentUser = db.getCurrentUser();
      const currentState = get();
      if (currentUser) {
        set({ user: currentUser as User });
      } else if (db.isSynced && currentState.user) {
         console.warn("[Auth] User lost in sync. Forcing logout.");
         set({ user: null, token: null });
      } else if (!db.isSynced && currentState.user) {
         if (!window.localStorage.getItem('token')) {
            set({ user: null, token: null });
         }
      }
    });

    const initApp = async () => {
      try {
        await db.init();
      } catch (err) {
        console.error("[CTO Diagnostic] DB Initialization Failed. Falling back to localized session.", err);
      }

      const currentState = get();
      if (!currentState.user) {
          const storedToken = localStorage.getItem('token');
          if (storedToken) {
            const verifiedUser = db.verifyToken(storedToken);
            if (verifiedUser) {
              set({ token: storedToken, user: verifiedUser as User });
            } else {
              set({ token: null });
              localStorage.removeItem('token');
            }
          }
      }
      
      set({ isLoading: false });
    };

    initApp();

    // Ideally we would want to return unsubscribe, but zustand init action is usually called once
    // We can store the unsubscribe function if needed, but for singleton store, it's fine.
  },

  login: async (email, pass) => {
    const res = await db.login(email, pass);
    if (res.success && res.token) {
      set({ token: res.token });
      localStorage.setItem('token', res.token);
      
      const loggedInUser = res.user || db.getCurrentUser();
      if (loggedInUser) {
        set({ user: loggedInUser as User });
        // Record the sign-in for the audit log; never let this block or break signing in.
        db.recordLogin(loggedInUser as User).catch(e => console.warn('Could not record sign-in:', e));
      } else {
        console.warn("[AuthStore] Login succeeded but user object is missing from both cloud and local cache.");
      }
    }
    return res;
  },

  register: async (data) => {
    const res = await db.registerOwner(data);
    if (res.success && res.token && res.user) {
      set({ token: res.token, user: res.user as User });
      localStorage.setItem('token', res.token);
    }
    return res;
  },

  forgotPassword: async (email) => {
    return await db.sendPasswordReset(email);
  },

  completeSetup: async (bizId, data) => {
     await db.completeBusinessSetup(bizId, data);
  },

  logout: async () => {
    await db.logout(); 
    set({ token: null, user: null });
  }
}));
