import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { getInitialHomeFormula, getNextRandomFormula } from '../../services/formulaBank';

/**
 * FormulaTicker
 * Persistent borderless formula spotlight rendered beneath the header version number.
 * Keeps the active formula unchanged across all sub-menus and only rotates to a new
 * random formula when the user navigates to (or revisits) the Home screen (`/`).
 */
const FormulaTicker = () => {
  const location = useLocation();
  const [formula, setFormula] = useState(() => getInitialHomeFormula());
  const prevLocationKeyRef = useRef(location.key);

  useEffect(() => {
    if (location.key !== prevLocationKeyRef.current) {
      prevLocationKeyRef.current = location.key;
      if (location.pathname === '/') {
        setFormula((prev) => getNextRandomFormula(prev?.id || null));
      }
    }
  }, [location.pathname, location.key]);

  if (!formula) return null;

  return (
    <section
      className="formula-ticker"
      aria-label="Operations Research and Management Formula Spotlight"
    >
      <div className="formula-ticker-topic">{formula.topic}</div>
      <div className="formula-ticker-equation">{formula.formula}</div>
      <div className="formula-ticker-note">{formula.note}</div>
    </section>
  );
};

export default FormulaTicker;
