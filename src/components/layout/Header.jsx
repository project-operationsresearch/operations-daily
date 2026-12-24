import React from 'react';
import { Link } from 'react-router-dom';
import logoMain from '../../assets/logo-main.png';
import FormulaTicker from '../common/FormulaTicker';
import { APP_RELEASE_VERSION } from '../../../shared/releaseNotes';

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
          <span className="logo-subtitle">A WEBSITE FOR LEARNING OPERATIONS RESEARCH &amp; MANAGEMENT</span>
          <span className="logo-version">VERSION {APP_RELEASE_VERSION}</span>
        </div>
      </Link>
      <FormulaTicker />
    </header>
  );
};

export default Header;
