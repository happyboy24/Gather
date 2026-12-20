import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AuthProvider } from './context/AuthContext';
// import { LoginPage } from './pages/LoginPage';    // magic link disabled
// import { VerifyPage } from './pages/VerifyPage';  // magic link disabled
import { SharePage } from './pages/SharePage';
import './styles.css';

function Router() {
  const path = window.location.pathname;

  // if (path === '/login') return <LoginPage />;         // magic link disabled
  // if (path.startsWith('/auth/verify')) return <VerifyPage />; // magic link disabled
  if (path.startsWith('/share/')) return <SharePage />;

  return <App />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <Router />
    </AuthProvider>
  </React.StrictMode>,
);
