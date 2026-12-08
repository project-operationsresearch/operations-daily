import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

/**
 * Navbar — Top-left curved return arrow button shown on all non-home pages.
 * Matches all 22 uploaded draft screens.
 */
const Navbar = ({ backTo = '/', label = 'Go back' }) => {
  const navigate = useNavigate();
  const location = useLocation();

  if (location.pathname === '/') return null;

  const handleBack = () => {
    if (typeof backTo === 'function') {
      backTo();
    } else {
      navigate(backTo);
    }
  };

  return (
    <button
      onClick={handleBack}
      className="top-return-arrow-btn"
      title={label || 'Go back'}
      aria-label={label || 'Go back'}
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="return-arrow-svg"
      >
        <path
          d="M17 11L5 23L17 35V27H27C32.5228 27 37 31.4772 37 37V39H44V37C44 27.6112 36.3888 20 27 20H17V11Z"
          fill="currentColor"
        />
      </svg>
    </button>
  );
};

export default Navbar;
