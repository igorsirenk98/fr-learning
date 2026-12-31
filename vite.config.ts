import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Относительные пути: сайт работает в любой папке, в том числе https://имя.github.io/репозиторий/.
  base: './',
  plugins: [VitePWA({
    // Когда ставить обновление, решает src/main.tsx: страница не должна перезагрузиться посреди теста.
    registerType: 'prompt',
    manifest: {
      name: 'Французский A1–B1', short_name: 'Французский', lang: 'ru',
      description: 'Уроки французского, которые работают без интернета',
      start_url: './', scope: './', display: 'standalone',
      background_color: '#e6f2eb', theme_color: '#0f6a50',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,mp3}'], cleanupOutdatedCaches: true },
  })],
});
