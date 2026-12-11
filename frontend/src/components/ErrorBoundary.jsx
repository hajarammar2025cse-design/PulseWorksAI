import { Component } from 'react';

class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('PulseWorks UI error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-boundary" role="alert">
          <div className="auth-card">
            <div className="auth-kicker">PULSEWORKS AI</div>
            <h1>This page could not be displayed</h1>
            <p className="auth-subtitle">Reload the application to continue. Your saved tasks remain in your account.</p>
            <button className="primary-btn" type="button" onClick={() => window.location.reload()}>Reload application</button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
