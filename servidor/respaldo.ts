// Copia de la partida que guarda la tele en el modo en línea: cifrada y autenticada (AES-256-GCM) y
// atada a su sala. El navegador no puede leerla ni cambiarla.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { Estado } from '../compartido/tipos.ts';
import { esEstadoValido } from './persistencia.ts';

const IV = 12;
const SELLO = 16;

export interface Respaldo {
  sellar: (sala: string, estado: Estado, ahora: number) => string;
  /** null si está manipulada, es de otra sala o de otra clave, o ha caducado. */
  abrir: (sala: string, copia: string, ahora: number, caducaMs: number) => Estado | null;
}

export function crearRespaldo(clave: string): Respaldo {
  const k = createHash('sha256').update(clave).digest();
  const atadura = (sala: string) => Buffer.from(`campanitas:1:${sala}`);
  return {
    sellar(sala, estado, ahora) {
      const iv = randomBytes(IV);
      const c = createCipheriv('aes-256-gcm', k, iv, { authTagLength: SELLO });
      c.setAAD(atadura(sala));
      const cifrado = Buffer.concat([c.update(JSON.stringify({ en: ahora, estado }), 'utf8'), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), cifrado]).toString('base64');
    },
    abrir(sala, copia, ahora, caducaMs) {
      try {
        const b = Buffer.from(copia, 'base64');
        const d = createDecipheriv('aes-256-gcm', k, b.subarray(0, IV), { authTagLength: SELLO });
        d.setAAD(atadura(sala));
        d.setAuthTag(b.subarray(IV, IV + SELLO));
        const claro = Buffer.concat([d.update(b.subarray(IV + SELLO)), d.final()]).toString('utf8');
        const { en, estado } = JSON.parse(claro);
        return ahora - en <= caducaMs && esEstadoValido(estado) ? estado : null;
      } catch {
        return null;
      }
    },
  };
}
