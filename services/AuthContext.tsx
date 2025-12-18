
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
