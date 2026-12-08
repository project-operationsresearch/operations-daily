import React from 'react';
import { Link } from 'react-router-dom';
import logoMain from '../../assets/logo-main.png';

const Header = () => {

  return (
    <header className="app-header">
      <Link to="/" className="logo-link" title="Return to Home">
        <img
          src={logoMain}
          alt="Operations Daily"
          className="logo-image"
        />
        <div className="logo-meta">
          <span className="logo-subtitle">A WEBSITE FOR LEARNING OPERATIONS RESEARCH</span>
          <span className="logo-version">VER 2.0.0</span>
        </div>
      </Link>
    </header>
  );
};

export default Header;
