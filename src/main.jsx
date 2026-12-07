import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/base.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

/**
 * Sin parpadeo al entrar: se muestra la página cuando las letras del diseño ya cargaron
 * (como máximo 1,2 s: con internet lento no se deja la pantalla vacía).
 */
const MAXIMO_ESPERA_LETRAS_MS = 1200;
const mostrar = () => document.documentElement.classList.remove('cargando');
const LETRAS = ['400 1em "Open Sans"', '600 1em "Open Sans"', '700 1em "Open Sans"', '400 1em Outfit', '600 1em Outfit'];
const letrasListas = document.fonts?.load
  ? Promise.all(LETRAS.map((f) => document.fonts.load(f).catch(() => null)))
  : Promise.resolve();
Promise.race([letrasListas, new Promise((r) => setTimeout(r, MAXIMO_ESPERA_LETRAS_MS))]).then(() =>
  requestAnimationFrame(mostrar)
);
