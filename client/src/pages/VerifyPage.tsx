import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { verifyMagicToken } from '../services/apiClient';

// Module-level set prevents the same token being consumed twice within one page load,
// which matters in React StrictMode where effects fire twice in development.
const verifiedTokens = new Set<string>();

export function VerifyPage() {
  const { signIn } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');

    if (!token) {
      setErrorMsg('No sign-in token found in the link.');
      setStatus('error');
      return;
    }

    // Already verified this token in this page session — skip the second StrictMode call.
    if (verifiedTokens.has(token)) return;
    verifiedTokens.add(token);

    let cancelled = false;

    verifyMagicToken(token)
      .then(({ token: jwt, user }) => {
        if (cancelled) return;
        signIn(jwt, user);
        setStatus('success');
        setTimeout(() => { window.location.href = '/'; }, 1200);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // If it fails, remove from the set so a manual retry can try again.
        verifiedTokens.delete(token);
        setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
        setStatus('error');
      });

    return () => { cancelled = true; };
  }, [signIn]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Gather home">
          <span className="wordmark-mark">g.</span>gather
        </a>
      </header>
      <section className="auth-page">
        <div className="auth-card">
          {status === 'loading' && (
            <>
              <div className="auth-spinner" aria-hidden="true" />
              <h1 className="auth-title">Signing you in…</h1>
            </>
          )}
          {status === 'success' && (
            <>
              <div className="auth-icon auth-icon-success">✓</div>
              <h1 className="auth-title">You're in!</h1>
              <p className="auth-subtitle">Taking you to the wall…</p>
            </>
          )}
          {status === 'error' && (
            <>
              <div className="auth-icon">×</div>
              <h1 className="auth-title">Link expired</h1>
              <p className="auth-subtitle">{errorMsg}</p>
              <a className="button button-dark" href="/login">Request a new link</a>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
