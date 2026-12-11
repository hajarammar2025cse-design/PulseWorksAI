
import { useState } from 'react';
import { getAuthError, signUp } from '../services/authService.js';

function SignUpPage({ navigate }) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);

    const name = form.get('name');
    const email = form.get('email');
    const password = form.get('password');
    const confirmPassword = form.get('confirmPassword');

    if (password !== confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setMessage('Password must contain at least 8 characters.');
      return;
    }

    setMessage('');
    setSubmitting(true);

    try {
      await signUp({
        name,
        email,
        password
      });

      navigate('/login');

    } catch (error) {
      setMessage(getAuthError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-card">
      <div className="auth-kicker">GET STARTED</div>

      <h1>Create your account</h1>

      <p className="auth-subtitle">
        Set up your account to organize work with PulseWorks.
      </p>

      <form onSubmit={submit}>
        <label>
          Full name
          <input
            type="text"
            name="name"
            placeholder="Your name"
            autoComplete="name"
            required
          />
        </label>

        <label>
          Email address
          <input
            type="email"
            name="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            name="password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            minLength="8"
            required
          />
        </label>

        <label>
          Confirm password
          <input
            type="password"
            name="confirmPassword"
            placeholder="Enter password again"
            autoComplete="new-password"
            minLength="8"
            required
          />
        </label>

        {message && (
          <p className="auth-message" role="status">
            {message}
          </p>
        )}

        <button
          className="primary-btn auth-submit"
          type="submit"
          disabled={submitting}
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account?{' '}
        <button type="button" onClick={() => navigate('/login')}>
          Sign in
        </button>
      </p>
    </section>
  );
}

export default SignUpPage;
