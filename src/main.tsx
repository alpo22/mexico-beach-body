import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { StoreProvider } from './store';
import './styles.css';

// Ask the browser to keep this site's storage (not evicted under storage pressure).
navigator.storage?.persist?.().catch(() => {});

// Offline support. The service worker only caches app files; it never touches your data.
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
);
