import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted type: Barlow Condensed for display and numerals, Barlow for reading.
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import { App } from './App';
import { startPersistence } from './flux/persist';
import './styles.css';

startPersistence(localStorage);

createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
);
