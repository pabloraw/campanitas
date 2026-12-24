// Piezas de la partida sin tablero: lo que en otras partidas se ve en la tele pasa a los móviles.
import { useState } from 'preact/hooks';
import { ASSETS, type NombreAsset } from '../compartido/assets.ts';
import { EQUIPOS, type Equipo } from '../compartido/constantes.ts';
import { ESCENA, type Punto } from '../compartido/escena.ts';
import type { VistaMovil } from '../compartido/vistas.ts';
import { alternarMusica, musicaApagada } from '../tele/musica.ts';
import { Arte, Boton, nombreCorto } from './piezas.tsx';

export const delEquipo = (e: Equipo) => (e === 'estrella' ? 'de la estrella' : 'de la hoguera');

/** Las campanitas de los dos equipos y las que hacen falta. */
export function Tanteo({ v }: { v: VistaMovil }) {
  return (
    <div class="tanteo">
      {EQUIPOS.map((e) => (
        <div class="tanteo-equipo" data-de={e} key={e}>
          <span class="tanteo-puntos">
            <Arte n="campanita" />
            {v.puntos[e]}
          </span>
          <span class="tanteo-nombre">{nombreCorto(e)}</span>
        </div>
      ))}
      <p class="tanteo-meta">Meta: {v.meta}</p>
    </div>
  );
}

/** Los dos pastores van hacia el portal, que está en el centro, cada uno por su lado. */
export function Carrera({ v }: { v: VistaMovil }) {
  return (
    <div class="carrera">
      <Tanteo v={v} />
      <div class="camino">
        <Arte n="portal-encendido" clase="camino-portal" />
        {EQUIPOS.map((e) => {
          // En un empate llegan los dos juntos, como en la tele.
          const llega = (v.fase === 'final' && v.ganador === 'empate') || (v.meta > 0 && v.puntos[e] >= v.meta);
          // Quien no ha llegado no recorre todo el camino: se tiene que ver que aún le falta.
          const avance = llega ? 1 : (v.meta > 0 ? Math.max(0, v.puntos[e]) / v.meta : 0) * ESCENA.pastor.tramo;
          return (
            <div class="camino-lado" data-de={e} key={e}>
              {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} class={i / 6 < avance ? 'andado' : undefined} style={{ '--en': i / 5 }} />)}
              <img class="camino-pastor" src={`/arte/pastor-${e}-${llega ? 'celebrando' : 'quieto'}.webp`} alt="" style={{ '--en': avance }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BotonMusica() {
  const [apagada, setApagada] = useState(musicaApagada);
  return (
    <button type="button" class="musica" onClick={() => { alternarMusica(); setApagada(musicaApagada()); }}>
      {apagada ? 'Poner música' : 'Quitar música'}
    </button>
  );
}

/** El trozo del lienzo de la tele (escena.json) que se ve: el portal con la estrella y los que llegan. */
const MARCO = { x: 590, y: 245, ancho: 740, alto: 590 };

function Figura({ n, en, escala = en.escala }: { n: NombreAsset; en: Punto; escala?: number }) {
  const { ancho, pivote } = ASSETS[n];
  return (
    <img
      src={`/arte/${n}.webp`}
      alt=""
      style={{
        left: `${((en.x - pivote[0]! * escala - MARCO.x) / MARCO.ancho) * 100}%`,
        top: `${((en.y - pivote[1]! * escala - MARCO.y) / MARCO.alto) * 100}%`,
        width: `${((ancho * escala) / MARCO.ancho) * 100}%`,
      }}
    />
  );
}

export function Belen({ llegan }: { llegan: Equipo[] }) {
  return (
    <div class="belen" style={{ aspectRatio: `${MARCO.ancho} / ${MARCO.alto}` }}>
      <Figura n="estrella" en={{ ...ESCENA.estrella, y: 350 }} />
      <Figura n="portal-encendido" en={ESCENA.portal} />
      {(Object.keys(ESCENA.figuras) as (keyof typeof ESCENA.figuras)[]).map((n) => <Figura key={n} n={n} en={ESCENA.figuras[n]} />)}
      {llegan.map((e) => (
        <Figura key={e} n={`pastor-${e}-adorando`} en={ESCENA.llegada[e]} escala={ESCENA.llegada[e].escala * ESCENA.pastor.escalaBase} />
      ))}
    </div>
  );
}

/** «Enviar el enlace»: con el menú de compartir del móvil; si no lo hay, se copia. */
export function Enviar({ url, equipo, clase = 'principal' }: { url: string; equipo: Equipo; clase?: string }) {
  const [hecho, setHecho] = useState('');
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setHecho('Enlace copiado. Pegadlo en un mensaje.');
    } catch { setHecho(url); }
  };
  const enviar = async () => {
    if (!navigator.share) return copiar();
    try {
      await navigator.share({ title: 'Campanitas', text: `Entra en el equipo ${delEquipo(equipo)}`, url });
    } catch (e) {
      // Cerrar el menú de compartir no es un fallo.
      if ((e as Error).name !== 'AbortError') await copiar();
    }
  };
  return (
    <>
      {hecho && <p class="enviado" role="status">{hecho}</p>}
      <Boton clase={clase} onPulsar={() => void enviar()}>Enviar el enlace</Boton>
    </>
  );
}
