import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/styles/index.css';
import { applySavedThemeEarly } from './ui/theme';

applySavedThemeEarly();

// Ask the browser not to clear this app's data when the device is low on
// space. All records live only on the device, so this matters.
navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
