import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './fonts';
import { startPwa } from './pwa';
import { AccessGate } from './auth/AccessGate';

// Installable app with offline support (service workers only run in the built app).
if (import.meta.env.PROD) startPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* When university sign-in is configured, only signed-in accounts get past this. */}
    <AccessGate>
      <App />
    </AccessGate>
  </StrictMode>,
);
