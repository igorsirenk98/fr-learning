import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Относительные пути: сайт работает в любой папке, в том числе https://имя.github.io/репозиторий/.
  base: './',
  plugins: [VitePWA({
    // Обновление ставится по кнопке, чтобы страница не перезагрузилась посреди теста.
    registerType: 'prompt',
    manifest: {
      name: 'Французский A1–B1', short_name: 'Французский', lang: 'ru',
      description: 'Уроки французского, которые работают без интернета',
      start_url: './', scope: './', display: 'standalone',
      background_color: '#f4f6fa', theme_color: '#1b3f94',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,mp3}'], cleanupOutdatedCaches: true },
  })],
});
