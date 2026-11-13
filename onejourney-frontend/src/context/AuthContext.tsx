import { createContext, useContext, useState, ReactNode } from 'react';
import api from '@/services/api';
import type { User, LoginRequest, RegisterRequest, ApiResponse, AuthResponse } from '@/types';
import { storageKeys } from '@/config/storage';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: LoginRequest) => Promise<ApiResponse<AuthResponse>>;
  register: (data: RegisterRequest) => Promise<ApiResponse<AuthResponse>>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getStoredUser(): User | null {
  const storedUser = localStorage.getItem(storageKeys.user);
  const token = localStorage.getItem(storageKeys.token);

  if (!storedUser || !token) {
    return null;
  }

  try {
    return JSON.parse(storedUser) as User;
  } catch {
    localStorage.removeItem(storageKeys.user);
    localStorage.removeItem(storageKeys.token);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getStoredUser);

  const login = async (data: LoginRequest): Promise<ApiResponse<AuthResponse>> => {
    const response = await api.post<ApiResponse<AuthResponse>>('/auth/login', data);
    if (response.data.success && response.data.data) {
      const { token, user: userData } = response.data.data;
      localStorage.setItem(storageKeys.token, token);
      localStorage.setItem(storageKeys.user, JSON.stringify(userData));
      setUser(userData);
    }
    return response.data;
  };

  const register = async (data: RegisterRequest): Promise<ApiResponse<AuthResponse>> => {
    const response = await api.post<ApiResponse<AuthResponse>>('/auth/register', data);
    if (response.data.success && response.data.data) {
      const { token, user: userData } = response.data.data;
      localStorage.setItem(storageKeys.token, token);
      localStorage.setItem(storageKeys.user, JSON.stringify(userData));
      setUser(userData);
    }
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem(storageKeys.token);
    localStorage.removeItem(storageKeys.user);
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading: false, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

