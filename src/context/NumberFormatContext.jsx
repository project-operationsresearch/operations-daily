import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  NUMBER_DISPLAY_MODES,
  DEFAULT_NUMBER_FORMAT,
  normalizeDisplayMode,
  normalizeDecimalPlaces,
} from '../services/numberFormatService';

const STORAGE_KEY_MODE = 'op_number_display_mode';
const STORAGE_KEY_DECIMALS = 'op_decimal_places';

const NumberFormatContext = createContext({
  mode: DEFAULT_NUMBER_FORMAT.mode,
  decimalPlaces: DEFAULT_NUMBER_FORMAT.decimalPlaces,
  formatConfig: DEFAULT_NUMBER_FORMAT,
  setMode: () => {},
  setDecimalPlaces: () => {},
});

export const NumberFormatProvider = ({ children }) => {
  const [mode, setModeState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MODE);
      return normalizeDisplayMode(saved || DEFAULT_NUMBER_FORMAT.mode);
    } catch {
      return DEFAULT_NUMBER_FORMAT.mode;
    }
  });

  const [decimalPlaces, setDecimalPlacesState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DECIMALS);
      if (saved === null || saved === undefined || saved === '') {
        return DEFAULT_NUMBER_FORMAT.decimalPlaces;
      }
      return normalizeDecimalPlaces(saved);
    } catch {
      return DEFAULT_NUMBER_FORMAT.decimalPlaces;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MODE, mode);
    } catch {
      // Ignore storage quota errors in restricted iframe environments
    }
  }, [mode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DECIMALS, String(decimalPlaces));
    } catch {
      // Ignore storage quota errors in restricted iframe environments
    }
  }, [decimalPlaces]);

  const setMode = (nextMode) => {
    setModeState(normalizeDisplayMode(nextMode));
  };

  const setDecimalPlaces = (nextPlaces) => {
    setDecimalPlacesState(normalizeDecimalPlaces(nextPlaces));
  };

  const value = useMemo(
    () => ({
      mode,
      decimalPlaces,
      isDecimal: mode === NUMBER_DISPLAY_MODES.DECIMAL,
      isFraction: mode === NUMBER_DISPLAY_MODES.FRACTION,
      formatConfig: { mode, decimalPlaces },
      setMode,
      setDecimalPlaces,
    }),
    [mode, decimalPlaces]
  );

  return (
    <NumberFormatContext.Provider value={value}>
      {children}
    </NumberFormatContext.Provider>
  );
};

export const useNumberFormat = () => useContext(NumberFormatContext);
