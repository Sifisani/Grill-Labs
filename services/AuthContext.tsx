import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { User, LoginResponse } from '../types';
import { db } from './db';

interface RegisterData {
  name: string;
  email: string;
  password: string;
  businessName: string;
  phone: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, pass: string) => Promise<LoginResponse>;
  register: (data: RegisterData) => Promise<LoginResponse>;
  logout: () => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  login: async () => ({ success: false }),
  register: async () => ({ success: false }),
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

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};
