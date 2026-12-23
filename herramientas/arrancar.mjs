// npm start: instala y compila solo si hace falta (sin eso no necesita internet) y arranca el servidor.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
process.chdir(raiz);
if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error(`Hace falta Node 24 o posterior (este es ${process.versions.node}).`);
  process.exit(1);
}

const ejecutar = (orden, args, opciones = {}) => {
  const r = spawnSync(orden, args, { stdio: 'inherit', ...opciones });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

const paquete = JSON.parse(readFileSync('package.json', 'utf8'));
const instalado = Object.entries(paquete.dependencies).every(([nombre, version]) => {
  try { return JSON.parse(readFileSync(join('node_modules', nombre, 'package.json'), 'utf8')).version === version; }
  catch { return false; }
});
if (!instalado) {
  console.log('Instalando dependencias (hace falta internet, solo la primera vez)...');
  ejecutar('npm', ['ci'], { shell: process.platform === 'win32' });
}

const hash = createHash('sha1');
const recorrer = (ruta) => {
  for (const d of readdirSync(ruta, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const hijo = join(ruta, d.name);
    if (d.isDirectory()) recorrer(hijo);
    else if (!d.name.endsWith('.test.ts')) hash.update(hijo).update(readFileSync(hijo));
  }
};
['tele', 'movil', 'compartido'].forEach(recorrer);
for (const f of ['vite.config.ts', 'package-lock.json']) hash.update(readFileSync(f));
const huella = hash.digest('hex').slice(0, 12);

const marca = 'dist/.huella';
if (!existsSync(marca) || readFileSync(marca, 'utf8') !== huella) {
  console.log('Preparando las pantallas...');
  ejecutar(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error']);
  writeFileSync(marca, huella);
}

process.env.HUELLA = huella;
await import(pathToFileURL(join(raiz, 'servidor/main.ts')).href);
