
import { useState } from 'react';
import { getAuthError, signIn } from '../services/authService.js';

function LoginPage({ navigate, onAuthenticated }) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setSubmitting(true);

    const form = new FormData(event.currentTarget);

    try {
      await signIn({
        email: form.get('email'),
        password: form.get('password')
      });

      onAuthenticated();

    } catch (error) {
      setMessage(getAuthError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-card">
      <div className="auth-kicker">WELCOME BACK</div>
      <h1>Sign in to your account</h1>
      <p className="auth-subtitle">
        Enter your details to continue to your workspace.
      </p>

      <form onSubmit={submit}>
        <label>
          Email address
          <input type="email" name="email" placeholder="you@example.com" autoComplete="email" required />
        </label>

        <label>
          Password
          <input type="password" name="password" placeholder="Enter your password" autoComplete="current-password" required />
        </label>

        {message && <p className="auth-message" role="status">{message}</p>}

        <button className="primary-btn auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="auth-switch">
        New to PulseWorks?{' '}
        <button type="button" onClick={() => navigate('/signup')}>
          Create an account
        </button>
      </p>
    </section>
  );
}

export default LoginPage;
