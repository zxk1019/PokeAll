import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La carpeta en la que esta publicada (/PokeAll/) sale de "homepage" en package.json. En desarrollo es la raiz.
const { homepage } = JSON.parse(readFileSync('package.json', 'utf8'));

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? new URL(homepage).pathname : '/',
  plugins: [react()],
}));
