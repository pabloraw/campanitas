import { defineConfig } from 'vite';

const puerto = process.env.PUERTO ?? '2412';

export default defineConfig({
  publicDir: false,
  plugins: [{
    name: 'rutas-campanitas',
    configureServer(s) {
      s.middlewares.use((req, _res, next) => {
        const [ruta, q] = (req.url ?? '/').split('?');
        if (ruta === '/' || ruta === '/tele') req.url = '/tele/index.html';
        else if (ruta === '/m/estrella' || ruta === '/m/hoguera') req.url = '/movil/index.html';
        if (q && req.url !== ruta) req.url += `?${q}`;
        next();
      });
    },
  }],
  server: {
    host: true,
    proxy: { '/ws': { target: `ws://localhost:${puerto}`, ws: true }, '/arte': `http://localhost:${puerto}` },
  },
  build: {
    outDir: 'dist',
    assetsDir: '_app',
    rollupOptions: { input: { tele: 'tele/index.html', movil: 'movil/index.html' } },
  },
});
