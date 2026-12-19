import { useState } from 'react';
import { requestMagicLink } from '../services/apiClient';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await requestMagicLink(email.trim(), displayName.trim() || undefined);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Gather home">
          <span className="wordmark-mark">g.</span>gather
        </a>
      </header>

      <section className="auth-page">
        <div className="auth-card">
          {sent ? (
            <>
              <div className="auth-icon">✉</div>
              <h1 className="auth-title">Check your inbox</h1>
              <p className="auth-subtitle">
                We sent a sign-in link to <strong>{email}</strong>.<br />
                It expires in 15 minutes.
              </p>
              <button className="text-button auth-resend" onClick={() => setSent(false)}>
                Use a different email
              </button>
            </>
          ) : (
            <>
              <div className="auth-icon">g.</div>
              <h1 className="auth-title">Join the wall</h1>
              <p className="auth-subtitle">
                Enter your email and we'll send you a magic sign-in link — no password needed.
              </p>
              <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
                <label className="auth-label" htmlFor="auth-name">Your name</label>
                <input
                  id="auth-name"
                  className="auth-input"
                  type="text"
                  placeholder="e.g. Jamie"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  autoComplete="name"
                  maxLength={60}
                />
                <label className="auth-label" htmlFor="auth-email">Email address</label>
                <input
                  id="auth-email"
                  className="auth-input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  autoComplete="email"
                />
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button className="button button-dark auth-submit" type="submit" disabled={loading || !email.trim()}>
                  {loading ? 'Sending…' : 'Send sign-in link'}
                </button>
              </form>
              <p className="auth-footer-note">
                Already have photos on the wall? Use your original email to access them.
              </p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
