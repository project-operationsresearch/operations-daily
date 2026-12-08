import React from 'react';

/**
 * GlobalErrorBoundary
 * Catches any unhandled render or lifecycle errors across the app
 * and displays a retro-themed diagnostic recovery card instead of a blank screen.
 */
class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('GlobalErrorBoundary caught an unhandled exception:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.hash = '#/';
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ width: '100%', minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div className="retro-window-dialog" style={{ maxWidth: '620px', height: 'auto', minHeight: '380px', borderColor: 'var(--error-border)' }}>
            <div className="retro-window-header" style={{ background: 'var(--error-bg)', borderColor: 'var(--error-border)' }}>
              <div className="window-title" style={{ color: 'var(--error-text)' }}>
                APPLICATION SYSTEM EXCEPTION
              </div>
            </div>

            <div className="retro-window-body" style={{ gap: '18px', padding: '24px', textAlign: 'center', background: 'var(--bg-panel)' }}>
              <div style={{ fontSize: '1.25rem', color: 'var(--error-text)', fontWeight: 700, letterSpacing: '0.1em' }}>
                ⚠️ EXECUTION HALTED
              </div>

              <p style={{ color: 'var(--text-main)', fontSize: '0.88rem', lineHeight: '1.5' }}>
                An unexpected runtime condition occurred during component execution. The system intercepted this to prevent a crash.
              </p>

              {this.state.error?.message && (
                <div style={{
                  padding: '12px 14px',
                  background: 'var(--error-bg)',
                  border: '1px solid var(--error-border)',
                  borderRadius: '8px',
                  color: 'var(--error-text)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                  textAlign: 'left',
                  overflowX: 'auto',
                }}>
                  {this.state.error.message}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="pill-button"
                  style={{
                    borderColor: 'var(--error-border)',
                    color: 'var(--error-text)',
                    background: 'var(--error-bg)',
                    boxShadow: 'var(--card-shadow)',
                  }}
                >
                  RELOAD SYSTEM
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default GlobalErrorBoundary;
