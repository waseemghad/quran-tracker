import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Placeholder until phase 2 builds the real screens.
function App() {
  return <p style={{ fontFamily: 'system-ui', padding: 24 }}>Quran Tracker — scheduling logic only so far.</p>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
