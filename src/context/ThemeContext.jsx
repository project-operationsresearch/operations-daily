/**
 * Theme Context
 * Manages active theme state (dark/light/matrix) and persists to localStorage.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

/* ============================================================
   Theme Provider
   ============================================================ */
export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('op_theme') || 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('op_theme', theme);
    } catch {
      // Ignore storage access restrictions in private browsing / iframes
    }
  }, [theme]);

  const toggleTheme = (newTheme) => {
    setTheme(newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

/* ============================================================
   Hook
   ============================================================ */
export const useTheme = () => useContext(ThemeContext);

