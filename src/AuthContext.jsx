import React, { createContext, useContext, useState } from 'react';
import { apiUrl } from './config';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('iogenius_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const login = async (email, password) => {
    try {
      const response = await fetch(apiUrl('/api/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (data.status === 'success') {
        setUser(data.user);
        localStorage.setItem('iogenius_user', JSON.stringify(data.user));
        return { success: true };
      } else {
        return { success: false, message: data.message || 'Login failed' };
      }
    } catch (err) {
      console.error('Login error:', err);
      return {
        success: false,
        message: 'Cannot reach backend server. Tap the server status pill to check or set your backend URL.'
      };
    }
  };

  const signup = async (name, email, password) => {
    try {
      const response = await fetch(apiUrl('/api/signup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });
      const data = await response.json();
      if (data.status === 'success') {
        setUser(data.user);
        localStorage.setItem('iogenius_user', JSON.stringify(data.user));
        return { success: true };
      } else {
        return { success: false, message: data.message || 'Signup failed' };
      }
    } catch (err) {
      console.error('Signup error:', err);
      return {
        success: false,
        message: 'Cannot reach backend server. Tap the server status pill to check or set your backend URL.'
      };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('iogenius_user');
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
