import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadDb } from './lib/data';
import { LangProvider, startLang } from './lib/i18n';
import './styles.css';

startLang();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <App />
    </LangProvider>
  </StrictMode>,
);

// PWA: el service worker guarda la web y los datos para que funcione sin internet.
// Solo en producción, para que en desarrollo no se quede nada viejo en caché.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Despues de los datos: guarda la web entera y no debe retrasar lo que se esta viendo
  loadDb().catch(() => {}).then(() => navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')).catch(() => { /* sin PWA, la web sigue funcionando */ });
}
