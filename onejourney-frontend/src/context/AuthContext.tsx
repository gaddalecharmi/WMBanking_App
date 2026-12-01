import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api from '@/services/api';
import type { User, ApiResponse, LoginResponse } from '@/types';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginWithMpin: (mobileNumber: string, mpin: string) => Promise<ApiResponse<LoginResponse>>;
  loginStaff: (email: string, password: string) => Promise<ApiResponse<LoginResponse>>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('oj_user');
    const token = localStorage.getItem('oj_token');
    if (storedUser && token) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('oj_user');
        localStorage.removeItem('oj_token');
      }
    }
    setIsLoading(false);
  }, []);

  const persistSession = (res: ApiResponse<LoginResponse>) => {
    if (res.success && res.data) {
      localStorage.setItem('oj_token', res.data.token);
      localStorage.setItem('oj_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
    }
  };

  const loginWithMpin = async (mobileNumber: string, mpin: string) => {
    const { data } = await api.post<ApiResponse<LoginResponse>>('/auth/mpin/login', { mobileNumber, mpin });
    persistSession(data);
    return data;
  };

  const loginStaff = async (email: string, password: string) => {
    const { data } = await api.post<ApiResponse<LoginResponse>>('/auth/staff/login', { email, password });
    persistSession(data);
    return data;
  };

  const logout = () => {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('oj_token');
    localStorage.removeItem('oj_user');
    setUser(null);
    window.location.href = '/welcome';
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, loginWithMpin, loginStaff, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
