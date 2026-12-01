import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Raiz from './Raiz';

try {
  const tema = localStorage.getItem('tema');
  document.documentElement.classList.toggle('dark', tema !== 'claro');
} catch {
  /* armazenamento indisponível: fica no tema escuro */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);
