// Piezas compartidas por las pantallas del móvil.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { urlAsset, type NombreAsset } from '../compartido/assets.ts';
import { restanteAhora } from '../compartido/cliente.ts';
import { BLOQUEO_MOVIL_MS, EQUIPOS, MIN_JUGADORES, OPCIONES_SEGUNDOS, SEGUNDOS_RECOMENDADOS, type Equipo } from '../compartido/constantes.ts';
import { NOMBRE_EQUIPO } from '../compartido/textos.ts';
import type { Accion } from '../compartido/tipos.ts';
import type { VistaMovil } from '../compartido/vistas.ts';

export interface Props<P extends VistaMovil['pantalla'] = VistaMovil['pantalla']> {
  v: VistaMovil & { pantalla: P };
  recibidaEn: number;
  enviar: (accion: Accion) => void;
}

export const Arte = ({ n, clase }: { n: NombreAsset; clase?: string }) => (
  <img class={clase} src={urlAsset(n)} alt="" draggable={false} />
);

export const nombreCorto = (e: Equipo) => (e === 'estrella' ? 'La estrella' : 'La hoguera');

/** Cuerpo con desplazamiento y pie fijo para la acción principal. */
export function Pantalla({ clase = '', children, pie }: { clase?: string; children: ComponentChildren; pie?: ComponentChildren }) {
  return (
    <div class={`pantalla ${clase}`}>
      <div class="cuerpo"><div class="centrado">{children}</div></div>
      {pie && <div class="pie">{pie}</div>}
    </div>
  );
}

/** Botón que ignora los toques repetidos. */
export function Boton({ clase = 'principal', onPulsar, disabled, children, etiqueta }: {
  clase?: string;
  onPulsar: () => void;
  disabled?: boolean;
  children: ComponentChildren;
  etiqueta?: string;
}) {
  // Con 0, un toque en los primeros 400 ms de la página se perdía.
  const ultimo = useRef(-Infinity);
  return (
    <button
      type="button"
      class={`boton ${clase}`}
      disabled={disabled}
      aria-label={etiqueta}
      onClick={() => {
        const ahora = performance.now();
        if (ahora - ultimo.current < BLOQUEO_MOVIL_MS) return;
        ultimo.current = ahora;
        onPulsar();
      }}
    >
      {children}
    </button>
  );
}

/** Segundos que quedan, repintados a partir de la última vista. */
export function useSegundos(ms: () => number): number {
  const [, repintar] = useState(0);
  useEffect(() => {
    const id = setInterval(() => repintar((n) => n + 1), 100);
    return () => clearInterval(id);
  }, []);
  return Math.ceil(ms() / 1000);
}

export function Reloj({ v, recibidaEn, clase = '' }: { v: VistaMovil; recibidaEn: number; clase?: string }) {
  const s = useSegundos(() => restanteAhora(v.reloj, recibidaEn));
  return (
    <div class={`reloj ${clase} ${s <= 10 ? 'apurado' : ''}`} role="timer">
      <Arte n="icono-tiempo" />
      <span>{s}</span>
    </div>
  );
}

export function Marcador({ v }: { v: VistaMovil }) {
  return (
    <div class="marcador">
      {EQUIPOS.map((e) => (
        <div class="casilla placa-marcador" data-de={e} key={e}>
          <span class="casilla-nombre">{nombreCorto(e)}</span>
          <span class="casilla-puntos">
            <Arte n="campanita" />
            {v.puntos[e]}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Equipos({ v, solo }: { v: VistaMovil; solo?: Equipo }) {
  return (
    <>
      {(solo ? [solo] : EQUIPOS).map((e) => (
        <section class="equipo panel-pergamino" data-de={e} key={e}>
          <h2>
            <Arte n={`emblema-${e}`} />
            {NOMBRE_EQUIPO[e]}
          </h2>
          <ul class="fichas">
            {v.equipos[e].map((j) => <li key={j.id}>{j.nombre}</li>)}
          </ul>
        </section>
      ))}
    </>
  );
}

export function Ajustes({ v, enviar }: { v: VistaMovil; enviar: (a: Accion) => void }) {
  const { config, ajuste } = v;
  const { cartas } = config;
  const { recomendado, jugadores } = ajuste;
  const pedir = (n: number) => enviar({ tipo: 'config', cartas: n });
  return (
    <div class="ajustes panel-madera">
      <fieldset class="tamano">
        <legend>Palabras</legend>
        <div class="selector">
          <button type="button" aria-label="Menos palabras" disabled={cartas <= ajuste.minCartas} onClick={() => pedir(cartas - ajuste.paso)}>
            −
          </button>
          <output aria-live="polite">{cartas}</output>
          <button type="button" aria-label="Más palabras" disabled={cartas >= ajuste.maxCartas} onClick={() => pedir(cartas + ajuste.paso)}>
            +
          </button>
        </div>
        {jugadores < MIN_JUGADORES ? (
          <p class="aconsejo">El recomendado se calcula al apuntar jugadores</p>
        ) : cartas === recomendado ? (
          <p class="aconsejo elegido">Recomendado para {jugadores} jugadores: {recomendado}</p>
        ) : (
          <>
            <p class="aconsejo">Recomendado para {jugadores} jugadores: {recomendado}</p>
            <button type="button" class="volver" onClick={() => pedir(recomendado)}>Usar {recomendado}</button>
          </>
        )}
        <p class="resumen-ajuste">
          <strong>{ajuste.meta} campanitas para ganar</strong>
          <span>Duración aproximada: {ajuste.minutos} minutos</span>
        </p>
      </fieldset>
      <fieldset>
        <legend>Segundos por turno</legend>
        <div class="opciones">
          {OPCIONES_SEGUNDOS.map((s) => (
            <button type="button" key={s} aria-pressed={config.segundos === s} onClick={() => enviar({ tipo: 'config', segundos: s })}>
              {s}
            </button>
          ))}
        </div>
        <p class="aconsejo">Recomendado: {SEGUNDOS_RECOMENDADOS} segundos</p>
      </fieldset>
    </div>
  );
}

/** La palabra, tan grande como quepa sin partir ninguna. */
export function Ajustada({ texto }: { texto: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const letra = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const c = caja.current!;
    const l = letra.current!;
    const ajustar = () => {
      let min = 18;
      let max = 104;
      while (min < max) {
        const medio = Math.ceil((min + max) / 2);
        l.style.fontSize = `${medio}px`;
        if (l.scrollWidth <= l.clientWidth && l.offsetHeight <= c.clientHeight) min = medio;
        else max = medio - 1;
      }
      l.style.fontSize = `${min}px`;
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(c);
    void document.fonts.ready.then(ajustar);
    document.fonts.addEventListener('loadingdone', ajustar);
    return () => {
      ro.disconnect();
      document.fonts.removeEventListener('loadingdone', ajustar);
    };
  }, [texto]);
  return (
    <div class="ajustada" ref={caja}>
      <span ref={letra}>{texto}</span>
    </div>
  );
}
