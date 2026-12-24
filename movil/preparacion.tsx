// Antes de jugar: bienvenida, nombres, reparto y espera.
import { useEffect, useRef, useState } from 'preact/hooks';
import { MAX_JUGADORES, MAX_NOMBRE, MIN_JUGADORES } from '../compartido/constantes.ts';
import { otroEquipo } from '../compartido/constantes.ts';
import { NOMBRE_EQUIPO } from '../compartido/textos.ts';
import { delEquipo, Enviar } from './sintablero.tsx';
import { Ajustes, Arte, Boton, Equipos, Pantalla, type Props } from './piezas.tsx';

export function Bienvenida({ v, enviar }: Props<'bienvenida'>) {
  const otro = otroEquipo(v.equipo);
  // Sin tablero, este móvil es el que invita al otro.
  if (v.enlaces && !v.conectados[otro]) {
    return (
      <Pantalla clase="portada invitar" pie={<Enviar url={v.enlaces[otro].url} equipo={otro} />}>
        <h1>Falta el otro móvil</h1>
        <p>Que lo escanee alguien del equipo {delEquipo(otro)}.</p>
        <img class="qr" src={v.enlaces[otro].qr} alt="Código para el otro móvil" />
      </Pantalla>
    );
  }
  return (
    <Pantalla
      clase="portada"
      pie={
        <Boton disabled={!v.puedeApuntar} onPulsar={() => enviar({ tipo: 'apuntar.reclamar' })}>
          {v.puedeApuntar ? 'Apuntar jugadores' : 'Falta el otro móvil'}
        </Boton>
      }
    >
      <Arte n={`emblema-${v.equipo}`} clase="emblema" />
      <p class="sobre">Este móvil es de los</p>
      <h1>{NOMBRE_EQUIPO[v.equipo]}</h1>
      <p>{v.puedeApuntar ? 'Los dos móviles están listos. Una sola persona apunta los nombres.' : 'Escanead el otro código de la tele con el segundo móvil.'}</p>
      {!window.isSecureContext && <p class="nota">Para que no se apague la pantalla, poned el bloqueo automático en 5 minutos o más.</p>}
    </Pantalla>
  );
}

export function Apuntar({ v, enviar, aviso }: Props<'apuntar'> & { aviso: { texto: string; n: number } | null }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState('');
  const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null);
  const [borrando, setBorrando] = useState<number | null>(null);
  const enviado = useRef('');
  const n = v.jugadores.length;

  // Si el servidor rechaza el nombre (repetido), vuelve a la casilla para corregirlo.
  useEffect(() => {
    if (aviso && enviado.current) {
      const rechazado = enviado.current;
      enviado.current = '';
      setNombre((actual) => actual || rechazado);
    }
  }, [aviso?.n]);
  useEffect(() => { enviado.current = ''; }, [n]);

  const anadir = (e: Event) => {
    e.preventDefault();
    const limpio = nombre.trim();
    if (limpio) {
      enviado.current = limpio;
      enviar({ tipo: 'jugador.anadir', nombre: limpio });
      setNombre('');
    }
    entrada.current?.focus();
  };

  const corregir = (e: Event) => {
    e.preventDefault();
    if (!editando) return;
    const limpio = editando.nombre.trim();
    const anterior = v.jugadores.find((j) => j.id === editando.id)?.nombre;
    if (limpio && limpio !== anterior) enviar({ tipo: 'jugador.corregir', id: editando.id, nombre: limpio });
    setEditando(null);
    entrada.current?.focus();
  };

  return (
    <div class="pantalla apuntar">
      <form class="alta" onSubmit={anadir}>
        <label for="nombre">{n === 0 ? '¿Quién juega? Escribid los nombres' : n === 1 ? '1 persona apuntada' : `${n} personas apuntadas`}</label>
        <div class="alta-fila">
          <input
            id="nombre"
            ref={entrada}
            value={nombre}
            onInput={(e) => setNombre(e.currentTarget.value)}
            placeholder="Nombre"
            maxLength={MAX_NOMBRE}
            autocomplete="off"
            autocorrect="off"
            autocapitalize="words"
            spellcheck={false}
            enterkeyhint="send"
            disabled={n >= MAX_JUGADORES}
          />
          <button type="submit" class="boton oro" onMouseDown={(e) => e.preventDefault()}>Añadir</button>
        </div>
      </form>
      <div class="cuerpo">
        {n > 0 && (
          <p class="pista">Tocad un nombre para corregirlo</p>
        )}
        {n > 0 && (
          <ul class="lista panel-pergamino">
            {[...v.jugadores].reverse().map((j) => (
              <li key={j.id}>
                {editando?.id === j.id ? (
                  <form class="edicion" onSubmit={corregir}>
                    <input
                      value={editando.nombre}
                      onInput={(e) => setEditando({ id: j.id, nombre: e.currentTarget.value })}
                      maxLength={MAX_NOMBRE}
                      autocomplete="off"
                      autocapitalize="words"
                      enterkeyhint="done"
                      aria-label="Corregir nombre"
                      ref={(el) => { if (el && !el.dataset.enfocado) { el.dataset.enfocado = '1'; el.focus(); } }}
                    />
                    <button type="submit" class="mini guardar">Guardar</button>
                  </form>
                ) : borrando === j.id ? (
                  <>
                    <span class="quien">¿Borrar a {j.nombre}?</span>
                    <button type="button" class="mini peligro" onClick={() => { enviar({ tipo: 'jugador.borrar', id: j.id }); setBorrando(null); }}>Sí</button>
                    <button type="button" class="mini" onClick={() => setBorrando(null)}>No</button>
                  </>
                ) : (
                  <>
                    <button type="button" class="quien" onClick={() => { setEditando({ id: j.id, nombre: j.nombre }); setBorrando(null); }}>
                      <span>{j.nombre}</span>
                    </button>
                    <button type="button" class="mini borrar" aria-label={`Borrar a ${j.nombre}`} onClick={() => { setBorrando(j.id); setEditando(null); }}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <Ajustes v={v} enviar={enviar} />
      </div>
      <div class="pie">
        <Boton disabled={n < MIN_JUGADORES} onPulsar={() => enviar({ tipo: 'jugadores.listo' })}>
          {n >= MIN_JUGADORES ? 'Formar los equipos' : MIN_JUGADORES - n === 1 ? 'Falta 1 persona' : `Faltan ${MIN_JUGADORES - n} personas`}
        </Boton>
      </div>
    </div>
  );
}

export function Reparto({ v, enviar }: Props<'reparto'>) {
  return (
    <Pantalla
      pie={
        <>
          <Boton clase="madera" onPulsar={() => enviar({ tipo: 'reparto.rebarajar' })}>Volver a barajar</Boton>
          <Boton onPulsar={() => enviar({ tipo: 'partida.empezar' })}>Empezar</Boton>
        </>
      }
    >
      <h1>Los equipos</h1>
      <Equipos v={v} />
      <Ajustes v={v} enviar={enviar} />
      <Boton clase="madera" onPulsar={() => enviar({ tipo: 'reparto.volver' })}>Cambiar los nombres</Boton>
    </Pantalla>
  );
}

export function Esperar({ v }: Props<'esperar'>) {
  const reparto = v.fase === 'reparto';
  return (
    <Pantalla clase={reparto ? '' : 'portada'}>
      {!reparto && <Arte n={`emblema-${v.equipo}`} clase="emblema flota" />}
      <h1>{reparto ? 'Los equipos' : 'Esperando'}</h1>
      <p>{reparto ? 'El otro móvil decide cuándo empezar.' : 'El otro móvil está apuntando los nombres.'}</p>
      {reparto && (
        <>
          <Equipos v={v} solo={v.equipo} />
          <Equipos v={v} solo={v.equipo === 'estrella' ? 'hoguera' : 'estrella'} />
        </>
      )}
    </Pantalla>
  );
}
