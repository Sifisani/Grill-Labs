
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
    const initApp = async () => {
      await db.init();

      // Subscription to handle reactive profile updates from Cloud
      const unsubscribe = db.subscribe(() => {
        const currentUser = db.getCurrentUser();
        if (currentUser) {
          setUser(currentUser);
        }
      });

      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        const verifiedUser = db.verifyToken(storedToken);
        if (verifiedUser) {
          setToken(storedToken);
          setUser(verifiedUser);
        } else {
          // If token exists but user doc isn't in cache yet, we don't clear.
          // The background sync will eventually find it and trigger the subscriber above.
          setToken(storedToken);
        }
      }
      
      setIsLoading(false);
      return unsubscribe;
    };

    initApp();
  }, []);

  const login = async (email: string, pass: string) => {
    const res = await db.login(email, pass);
    if (res.success && res.token && res.user) {
      setToken(res.token);
      setUser(res.user as User);
      localStorage.setItem('token', res.token);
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

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, forgotPassword, completeSetup, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};
