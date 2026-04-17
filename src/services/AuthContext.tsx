import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { User, LoginResponse, TradingHourConfig, CostingMethod } from '../types';
import { db } from './db';

export interface RegisterData {
  name: string; 
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  userPhone: string;
  
  businessName: string;
  businessAddress: string;
  businessPostal: string;
  businessPhone: string;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, pass: string) => Promise<LoginResponse>;
  register: (data: RegisterData) => Promise<LoginResponse>;
  forgotPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  completeSetup: (bizId: string, data: { butcheryName: string, costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  login: async () => ({ success: false }),
  register: async () => ({ success: false }),
  forgotPassword: async () => ({ success: false }),
  completeSetup: async () => {},
  logout: () => {},
  isLoading: true,
});

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 1. Subscribe to DB changes first to ensure we catch updates
    const unsubscribe = db.subscribe(() => {
      const currentUser = db.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
      } else if (db.isSynced && user) {
         // CTO: Zombie State Fix
         // If DB is synced but currentUser is null, it means the user was removed from cache (e.g. deleted or tunnel mismatch).
         // We must logout to prevent "Access Denied" ghost screens.
         console.warn("[Auth] User lost in sync. Forcing logout.");
         setUser(null);
         setToken(null);
      } else if (!db.isSynced && user) {
         // If sync is lost and user was logged in, verify if we should logout
         // NOTE: db.isSynced might be false for local demo users, so we check token existence
         if (!window.localStorage.getItem('token')) {
            setUser(null);
            setToken(null);
         }
      }
    });

    const initApp = async () => {
      try {
        await db.init();
      } catch (err) {
        console.error("[CTO Diagnostic] DB Initialization Failed. Falling back to localized session.", err);
      }

      // Check for existing token only if user isn't already set
      if (!user) {
          const storedToken = localStorage.getItem('token');
          if (storedToken) {
            const verifiedUser = db.verifyToken(storedToken);
            if (verifiedUser) {
              setToken(storedToken);
              setUser(verifiedUser);
            } else {
              // Invalid token found, clear it
              setToken(null);
              localStorage.removeItem('token');
            }
          }
      }
      
      setIsLoading(false);
    };

    initApp();

    return () => {
        unsubscribe();
    };
  }, [user]);

  const login = async (email: string, pass: string) => {
    const res = await db.login(email, pass);
    if (res.success && res.token) {
      setToken(res.token);
      localStorage.setItem('token', res.token);
      
      const loggedInUser = res.user || db.getCurrentUser();
      if (loggedInUser) {
        setUser(loggedInUser as User);
      } else {
        console.warn("[AuthContext] Login succeeded but user object is missing from both cloud and local cache.");
      }
    }
    return res;
  };

  const register = async (data: RegisterData) => {
    const res = await db.registerOwner(data);
    if (res.success && res.token && res.user) {
      setToken(res.token);
      setUser(res.user as User);
      localStorage.setItem('token', res.token);
    }
    return res;
  };

  const forgotPassword = async (email: string) => {
    return await db.sendPasswordReset(email);
  };

  const completeSetup = async (bizId: string, data: { butcheryName: string, costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) => {
     await db.completeBusinessSetup(bizId, data);
  };

  const logout = async () => {
    await db.logout(); // Ensure DB cleanup (and local storage removal) happens first
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, forgotPassword, completeSetup, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};