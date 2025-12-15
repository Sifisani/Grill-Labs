import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { User, LoginResponse, TradingHourConfig, CostingMethod } from '../types';
import { db } from './db';

export interface RegisterData {
  // Account
  name: string; // Combined first/last from UI, or split
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  userPhone: string;
  
  // Business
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
  completeSetup: (bizId: string, data: { butcheryName: string, costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  login: async () => ({ success: false }),
  register: async () => ({ success: false }),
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
      // 1. Initialize the robust local database
      await db.init();

      // 2. Check for existing session
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        const user = db.verifyToken(storedToken);
        if (user) {
          setToken(storedToken);
          setUser(user);
        } else {
          localStorage.removeItem('token');
        }
      }
      setIsLoading(false);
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

  const completeSetup = async (bizId: string, data: { butcheryName: string, costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) => {
     await db.completeBusinessSetup(bizId, data);
     // Force refresh user context/business context logic if needed, 
     // but usually the DB subscription in Dashboard handles the data refresh.
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, completeSetup, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};