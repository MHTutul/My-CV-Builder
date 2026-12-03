import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './fonts';
import { startPwa } from './pwa';

// Installable app with offline support (service workers only run in the built app).
if (import.meta.env.PROD) startPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
