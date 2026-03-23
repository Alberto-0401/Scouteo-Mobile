import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loginRequest, LoginResponse } from '../api/auth';

interface User {
  token: string;
  rol: string;
  nombre: string;
  apellidos: string;
  clubId: number;
  equipoId: number | null;
  usuarioId: number;
  jugadorId: number | null;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    restoreSession();
  }, []);

  async function restoreSession() {
    try {
      const token = await AsyncStorage.getItem('jwt_token');
      const userDataStr = await AsyncStorage.getItem('user_data');
      if (token && userDataStr) {
        setUser(JSON.parse(userDataStr) as User);
      }
    } catch {
      // noop
    } finally {
      setIsLoading(false);
    }
  }

  async function login(email: string, password: string) {
    const response: LoginResponse = await loginRequest(email, password);
    const userData: User = {
      token: response.token,
      rol: response.rol,
      nombre: response.nombre,
      apellidos: response.apellidos,
      clubId: response.clubId,
      equipoId: response.equipoId,
      usuarioId: response.usuarioId,
      jugadorId: response.jugadorId ?? null,
    };
    await AsyncStorage.setItem('jwt_token', response.token);
    await AsyncStorage.setItem('user_data', JSON.stringify(userData));
    setUser(userData);
  }

  async function logout() {
    await AsyncStorage.removeItem('jwt_token');
    await AsyncStorage.removeItem('user_data');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
