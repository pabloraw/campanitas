// Arte definitivo: assets/web/<nombre>.webp, servido en /arte/<nombre>.webp. Medidas y pivotes en assets.json.
import fichas from './assets.json' with { type: 'json' };

export type NombreAsset = keyof typeof fichas;
export const ASSETS = fichas;
export const urlAsset = (nombre: NombreAsset): string => `/arte/${nombre}.webp`;
