// La ilustracion vuela desde su casilla hasta el escenario de su ficha (View Transitions; si el navegador no las tiene, enlace normal).
import type { MouseEvent } from 'react';
import { calm } from './pokemon';
import { navigate } from './router';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

export function flyTo(e: MouseEvent<HTMLAnchorElement>, id: number) {
  const img = e.currentTarget.querySelector('img');
  if (!img || calm || !document.startViewTransition || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const root = document.documentElement;
  img.style.viewTransitionName = 'big';
  document.startViewTransition(async () => {
    img.style.viewTransitionName = '';
    root.classList.add('flying');
    navigate(`/pokemon/${id}`);
    for (let i = 0; i < 25 && !document.querySelector(`.stage[data-id="${id}"]`); i++) await wait(16);
  }).finished.finally(() => root.classList.remove('flying'));
}
