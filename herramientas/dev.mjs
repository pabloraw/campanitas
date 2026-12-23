// Desarrollo: servidor con recarga en PUERTO y Vite (entrar por el puerto de Vite, 5173).
import { spawn } from 'node:child_process';

const hijos = [
  spawn(process.execPath, ['--watch', 'servidor/main.ts', '--sin-navegador', ...process.argv.slice(2)], { stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' }),
];
const parar = () => { for (const h of hijos) h.kill(); process.exit(); };
process.on('SIGINT', parar);
process.on('SIGTERM', parar);
for (const h of hijos) h.on('exit', parar);
