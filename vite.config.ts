import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `--mode demo`: gera um único index.html com dados fictícios (sem service worker),
// usado para publicar uma demonstração.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    mode === 'demo'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['icon.svg'],
          manifest: {
            name: 'saldo em dia',
            short_name: 'saldo em dia',
            description: 'Controle financeiro com saldo diário projetado',
            lang: 'pt-BR',
            theme_color: '#0f0a1a',
            background_color: '#0f0a1a',
            display: 'standalone',
            start_url: '.',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
        }),
  ],
  base: mode === 'demo' ? './' : '/',
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
  test: { environment: 'node' },
}));
