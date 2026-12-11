import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('coa_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('coa_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      if (data?.user) {
        setUser(data.user);
        localStorage.setItem('coa_user', JSON.stringify(data.user));
      }
    } catch (err) {
      // Only clear stored session when the token is explicitly invalid/expired (401)
      if (err.response?.status === 401) {
        localStorage.removeItem('coa_token');
        localStorage.removeItem('coa_user');
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', {
      email: String(email || '').trim().toLowerCase(),
      password,
    });
    localStorage.setItem('coa_token', data.token);
    localStorage.setItem('coa_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', {
      name: String(name || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      password,
    });
    localStorage.setItem('coa_token', data.token);
    localStorage.setItem('coa_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('coa_token');
    localStorage.removeItem('coa_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
