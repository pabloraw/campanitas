// Durante la partida: ronda, turno, vigilancia, pausa, resumen y final.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BLOQUEO_MOVIL_MS, BLOQUEO_RESUMEN_MS } from '../compartido/constantes.ts';
import { motivoVigente, NOMBRE_EQUIPO, REGLAS } from '../compartido/textos.ts';
import type { Accion, Evento, MotivoResumen } from '../compartido/tipos.ts';
import type { PalabraRevelada } from '../compartido/vistas.ts';
import { vibrar } from './dispositivo.ts';
import { Belen, BotonMusica, Carrera, Tanteo } from './sintablero.tsx';
import { Ajustada, Arte, Boton, Marcador, Pantalla, Reloj, useSegundos, type Props } from './piezas.tsx';

const quedan = (n: number) => (n === 1 ? 'queda 1 palabra' : `quedan ${n} palabras`);

export function Explicacion({ v, enviar }: Props<'explicacion'>) {
  const { titulo, regla } = REGLAS[v.ronda];
  return (
    <Pantalla
      clase="explicacion"
      pie={
        v.juega
          ? <Boton onPulsar={() => enviar({ tipo: 'ronda.entendido' })}>Entendido</Boton>
          : <p class="espera">Empieza el otro equipo. Escuchad bien la regla.</p>
      }
    >
      <Arte n={`ronda-${v.ronda}`} clase="ilustracion" />
      <div class="panel-pergamino regla">
        <p class="sobre">Ronda {v.ronda} de 3</p>
        <h1>{titulo}</h1>
        <p>{regla}</p>
      </div>
    </Pantalla>
  );
}

export function Preparado({ v, enviar }: Props<'preparado'>) {
  const persona = v.turno?.persona ?? '';
  return (
    <Pantalla
      clase="preparado"
      pie={
        v.juega ? (
          <>
            <Boton clase="principal gigante" onPulsar={() => enviar({ tipo: 'turno.empezar' })}>Empezar turno</Boton>
            <Boton clase="texto" onPulsar={() => enviar({ tipo: 'turno.saltarPersona' })}>No está, siguiente persona</Boton>
          </>
        ) : (
          <p class="espera">Vigilad que no hagan trampas.</p>
        )
      }
    >
      <div class="panel-pergamino turno-de" data-equipo={v.turno?.equipo}>
        <p class="sobre">{v.juega ? 'Te toca' : `Juegan los ${NOMBRE_EQUIPO[v.turno!.equipo].replace('Pastores', 'pastores')}`}</p>
        <h1 class="persona">{persona}</h1>
        <p>{v.juega ? `Coge este móvil y da las pistas a tu equipo.` : 'Da las pistas a su equipo.'}</p>
      </div>
      <p class="datos">Ronda {v.ronda}: {REGLAS[v.ronda].titulo.toLocaleLowerCase('es')}, {quedan(v.restantes)}</p>
      {v.sinTablero && <Carrera v={v} />}
      {v.sinTablero && v.juega && <BotonMusica />}
    </Pantalla>
  );
}

export function Cuenta({ v, recibidaEn }: Props<'cuenta'>) {
  const s = useSegundos(() => Math.max(0, (v.cuentaMs ?? 0) - (performance.now() - recibidaEn)));
  return (
    <Pantalla clase="portada cuenta">
      <p class="sobre">{v.juega ? 'Prepárate' : 'Atentos, empieza'}</p>
      <h1>{v.turno?.persona}</h1>
      <div class="numero" key={s}>{Math.max(1, s)}</div>
      <p>{REGLAS[v.ronda].regla}</p>
    </Pantalla>
  );
}

export function TurnoJuega({ v, recibidaEn, enviar }: Props<'turno-juega'>) {
  // Un solo bloqueo para los tres botones: evita el doble toque y el rebote al empezar.
  const libreEn = useRef(performance.now() + BLOQUEO_MOVIL_MS);
  const [bloqueado, setBloqueado] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(temporizador.current), []);
  const pulsar = (accion: Accion, vibracion: number | number[]) => {
    if (performance.now() < libreEn.current) return;
    libreEn.current = performance.now() + BLOQUEO_MOVIL_MS;
    setBloqueado(true);
    temporizador.current = setTimeout(() => setBloqueado(false), BLOQUEO_MOVIL_MS);
    vibrar(vibracion);
    enviar(accion);
  };
  const aciertos = v.aciertosTurno.length;
  return (
    <div class={`pantalla turno ${bloqueado ? 'bloqueado' : ''}`}>
      <div class="turno-cabeza">
        <Reloj v={v} recibidaEn={recibidaEn} />
        <div class="turno-cuenta" aria-label="Aciertos en este turno">
          <Arte n="campanita" />
          <span key={aciertos}>{aciertos}</span>
        </div>
        <button type="button" class="pausar" onClick={() => enviar({ tipo: 'turno.pausar' })}>Pausa</button>
      </div>
      <p class="turno-datos">{REGLAS[v.ronda].titulo}, {quedan(v.restantes)}</p>
      <div class="carta">
        <p class="categoria">{v.palabra.categoria}</p>
        <Ajustada texto={v.palabra.texto} />
      </div>
      <button
        type="button"
        class="boton madera deshacer"
        disabled={!v.puedeDeshacer}
        onClick={() => pulsar({ tipo: 'turno.deshacer', seq: v.seq }, [15, 60, 15])}
      >
        <Arte n="icono-deshacer" />
        Deshacer
      </button>
      <div class="jugadas">
        <button type="button" class="pasar" onClick={() => pulsar({ tipo: 'turno.pasar', seq: v.seq }, 20)}>
          <Arte n="icono-pasar" />
          <span>Pasar</span>
        </button>
        <button type="button" class="acertar" onClick={() => pulsar({ tipo: 'turno.acertar', seq: v.seq }, 45)}>
          <Arte n="icono-acertar" />
          <span>Acertada</span>
        </button>
      </div>
    </div>
  );
}

function ListaPalabras({ palabras, clase = '', ultima }: { palabras: PalabraRevelada[]; clase?: string; ultima?: number }) {
  return (
    <ul class={`palabras ${clase}`}>
      {palabras.map((p) => <li key={p.id} class={p.id === ultima ? 'ultima' : undefined}>{p.texto}</li>)}
    </ul>
  );
}

export function TurnoRival({ v, recibidaEn, enviar, eventos }: Props<'turno-rival'> & { eventos: Evento[] }) {
  const [destello, setDestello] = useState<{ id: number; clase: string; titulo: string; detalle: string } | null>(null);
  // La última palabra acertada solo se ve en la lista, resaltada.
  useEffect(() => {
    const e = eventos.findLast((x) => x.tipo === 'acierto' || x.tipo === 'pase' || x.tipo === 'deshecho');
    if (!e) return;
    if (e.tipo === 'acierto') setDestello({ id: e.id, clase: 'bien', titulo: '¡Acertada!', detalle: '' });
    else if (e.tipo === 'pase') setDestello({ id: e.id, clase: 'paso', titulo: 'Pasa', detalle: 'Esa palabra vuelve luego' });
    else if (e.tipo === 'deshecho')
      setDestello({ id: e.id, clase: 'atras', titulo: 'Deshecho', detalle: e.deshace === 'acierto' ? 'El último acierto no cuenta' : 'Recupera la palabra pasada' });
    vibrar(e.tipo === 'acierto' ? 60 : 20);
  }, [eventos]);
  useEffect(() => {
    if (!destello) return;
    const t = setTimeout(() => setDestello(null), 2600);
    return () => clearTimeout(t);
  }, [destello?.id]);

  const delTurno = new Set(v.aciertosTurno.map((p) => p.id));
  const antes = v.acertadasRonda.filter((p) => !delTurno.has(p.id));
  const pases = v.turno?.pases ?? 0;
  return (
    <Pantalla
      clase="rival"
      pie={v.esAnfitrion && <Boton clase="texto" onPulsar={() => enviar({ tipo: 'turno.pausar' })}>Pausar el turno</Boton>}
    >
      <p class="sobre">Juega {v.turno?.persona}, vigilad</p>
      {v.sinTablero && <Tanteo v={v} />}
      <Reloj v={v} recibidaEn={recibidaEn} clase="enorme" />
      <div class="aviso-jugada" aria-live="assertive">
        {destello ? (
          <div class={`destello ${destello.clase}`} key={destello.id}>
            <strong>{destello.titulo}</strong>
            {destello.detalle && <span>{destello.detalle}</span>}
          </div>
        ) : (
          <p class="regla-corta">{REGLAS[v.ronda].regla}</p>
        )}
      </div>
      <div class="panel-pergamino aciertos">
        <h2>
          <Arte n="campanita" />
          {delTurno.size === 1 ? '1 acierto' : `${delTurno.size} aciertos`}
          <small>{pases === 1 ? '1 pase' : `${pases} pases`}</small>
        </h2>
        <ListaPalabras palabras={[...v.aciertosTurno].reverse()} ultima={v.aciertosTurno.at(-1)?.id} />
        {antes.length > 0 && (
          <>
            <h3>Antes en esta ronda</h3>
            <ListaPalabras palabras={[...antes].reverse()} clase="antes" />
          </>
        )}
      </div>
    </Pantalla>
  );
}

export function Pausa({ v, enviar }: Props<'pausa'>) {
  return (
    <Pantalla
      clase="portada"
      pie={
        v.juega
          ? <Boton clase="principal gigante" onPulsar={() => enviar({ tipo: 'turno.reanudar' })}>Reanudar</Boton>
          : <p class="espera">Seguirá cuando pulse Reanudar el otro equipo.</p>
      }
    >
      {!v.sinTablero && <Arte n="icono-tiempo" clase="emblema" />}
      <h1>En pausa</h1>
      <p>Quedan {Math.ceil((v.reloj?.restanteMs ?? 0) / 1000)} segundos{v.turno ? ` a ${v.turno.persona}` : ''}.</p>
      {v.sinTablero && <Carrera v={v} />}
      {v.sinTablero && v.juega && <BotonMusica />}
    </Pantalla>
  );
}

const MOTIVO: Record<MotivoResumen, string> = {
  tiempo: 'Se acabó el tiempo',
  mazo: 'No quedan palabras',
  meta: '¡Habéis llegado al portal!',
};

export function ResumenJuega({ v, enviar }: Props<'resumen-juega'>) {
  const cuentan = v.aciertos.filter((a) => !a.anulado).length;
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setListo(true), BLOQUEO_RESUMEN_MS);
    return () => clearTimeout(t);
  }, []);
  const motivo = motivoVigente(v.motivo, v.puntos[v.equipo], v.meta, v.restantes);
  return (
    <Pantalla pie={<Boton disabled={!listo} onPulsar={() => enviar({ tipo: 'resumen.confirmar' })}>{cuentan === 1 ? 'Confirmar 1 acierto' : `Confirmar ${cuentan} aciertos`}</Boton>}>
      <h1>{motivo ? MOTIVO[motivo] : 'Turno terminado'}</h1>
      <p>{v.aciertos.length ? 'Si alguna no vale, quitadla.' : 'Esta vez no ha habido aciertos.'}</p>
      {v.aciertos.length > 0 && (
        <ul class="correccion">
          {v.aciertos.map(({ palabra, anulado }) => (
            <li key={palabra.id}>
              <button type="button" disabled={!listo} aria-pressed={!anulado} onClick={() => enviar({ tipo: 'resumen.alternar', palabraId: palabra.id })}>
                <span class="marca">{!anulado && <Arte n="icono-acertar" />}</span>
                <span class="texto">{palabra.texto}</span>
                <span class="accion">{anulado ? 'Devolver' : 'Quitar'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {v.sinTablero && <Carrera v={v} />}
      {v.sinTablero && <BotonMusica />}
    </Pantalla>
  );
}

export function ResumenRival({ v }: Props<'resumen-rival'>) {
  const n = v.aciertosTurno.length;
  const pases = v.turno?.pases ?? 0;
  const motivo = v.turno ? motivoVigente(v.motivo, v.puntos[v.turno.equipo], v.meta, v.restantes) : v.motivo;
  return (
    <Pantalla pie={<p class="espera">El otro equipo está revisando su turno.</p>}>
      <h1>{motivo === 'meta' ? '¡Han llegado al portal!' : motivo ? MOTIVO[motivo] : 'Turno terminado'}</h1>
      <p>{v.turno?.persona}: {n === 1 ? '1 acierto' : `${n} aciertos`} y {pases === 1 ? '1 pase' : `${pases} pases`}.</p>
      {v.sinTablero && <Carrera v={v} />}
      {n > 0 && (
        <div class="panel-pergamino aciertos">
          <ListaPalabras palabras={v.aciertosTurno} />
        </div>
      )}
    </Pantalla>
  );
}

export function Final({ v, enviar }: Props<'final'>) {
  const empate = v.ganador === 'empate';
  const gana = v.ganador === v.equipo;
  const figura = empate ? v.equipo : (v.ganador as 'estrella' | 'hoguera');
  return (
    <Pantalla
      clase="portada final"
      pie={
        v.esAnfitrion
          ? <Boton onPulsar={() => enviar({ tipo: 'partida.otra' })}>Otra partida</Boton>
          : <p class="espera">El otro móvil puede empezar otra partida.</p>
      }
    >
      {v.sinTablero
        ? <Belen llegan={empate ? ['estrella', 'hoguera'] : [figura]} />
        : <Arte n={`pastor-${figura}-celebrando`} clase="pastor" />}
      <h1>{empate ? '¡Llegáis juntos!' : gana ? '¡Habéis ganado!' : '¡Buena carrera!'}</h1>
      <p>{empate ? 'Empate: los dos equipos adoran al Niño a la vez.' : gana ? 'Habéis llegado al portal.' : `Los ${NOMBRE_EQUIPO[figura].replace('Pastores', 'pastores')} llegan primero al portal.`}</p>
      {v.sinTablero ? <Carrera v={v} /> : <Marcador v={v} />}
      {v.sinTablero && v.esAnfitrion && <BotonMusica />}
    </Pantalla>
  );
}
