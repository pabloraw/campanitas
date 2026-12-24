// Móvil de un equipo: conexión y elección de pantalla. El servidor decide todo lo demás.
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { urlAsset } from '../compartido/assets.ts';
import { conectar, salaDeRuta, type Cliente, type EstadoConexion } from '../compartido/cliente.ts';
import type { Equipo } from '../compartido/constantes.ts';
import type { MotivoSinSala } from '../compartido/mensajes.ts';
import { NOMBRE_EQUIPO } from '../compartido/textos.ts';
import type { Accion, Evento } from '../compartido/tipos.ts';
import type { VistaMovil } from '../compartido/vistas.ts';
import '../compartido/tema.css';
import './estilo.css';
import { bloquearToques } from './bloqueo.ts';
import { prepararDispositivo, vibrar } from './dispositivo.ts';
import { Arte, Boton, Pantalla } from './piezas.tsx';
import { Apuntar, Bienvenida, Esperar, Reparto } from './preparacion.tsx';
import { Cuenta, Explicacion, Final, Pausa, Preparado, ResumenJuega, ResumenRival, TurnoJuega, TurnoRival } from './juego.tsx';

const equipo: Equipo = location.pathname.includes('hoguera') ? 'hoguera' : 'estrella';
const SIN_EVENTOS: Evento[] = [];
/** Con sala en la dirección se juega por internet, no por la wifi de casa. */
const enLinea = salaDeRuta() !== null;
const SIN_SALA: Record<MotivoSinSala, [string, string]> = {
  falta: ['Falta el código de la sala', 'Escanead con la cámara el código que sale en la tele.'],
  desconocida: ['Esta sala no existe o ha caducado', 'Mirad la tele: si enseña un código nuevo, escanead ese.'],
  llena: ['Esta sala está llena', 'Hay demasiadas pantallas conectadas. Cerrad las que sobren.'],
};

function App() {
  const [datos, setDatos] = useState<{ v: VistaMovil; eventos: Evento[]; recibidaEn: number } | null>(null);
  const [conexion, setConexion] = useState<EstadoConexion>('conectando');
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null);
  const [cortado, setCortado] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sinSala, setSinSala] = useState<MotivoSinSala | null>(null);
  const cliente = useRef<Cliente>(null);

  useEffect(() => {
    let pantalla: string | null = null;
    cliente.current = conectar<VistaMovil>({
      rol: 'movil',
      equipo,
      alSala: setSinSala,
      alVista: (v, eventos, recibidaEn) => {
        setSinSala(null);
        // La primera vista (abrir o recargar) no bloquea: no venía nadie pulsando.
        if (pantalla !== null && pantalla !== v.pantalla) bloquearToques();
        pantalla = v.pantalla;
        setDatos({ v, eventos, recibidaEn });
        // La campana suena en la tele; el móvil que juega además vibra.
        if (v.turno?.equipo === v.equipo && eventos.some((e) => e.tipo === 'finTiempo')) vibrar([250, 120, 250]);
      },
      alConexion: setConexion,
      alError: (texto) => setAviso((a) => ({ texto, n: (a?.n ?? 0) + 1 })),
    });
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(t);
  }, [aviso?.n]);

  // Un corte muy breve no llega a enseñar el aviso, pero los botones quedan quietos desde el primer momento.
  useEffect(() => {
    if (conexion !== 'conectando') { setCortado(false); return; }
    const t = setTimeout(() => setCortado(true), 700);
    return () => clearTimeout(t);
  }, [conexion]);

  const v = datos?.v;
  useEffect(() => setMenu(false), [v?.pantalla]);

  const enviar = (accion: Accion) => cliente.current?.enviar(accion);

  let contenido;
  if (sinSala) {
    contenido = (
      <Pantalla
        clase="portada"
        pie={sinSala !== 'falta' && <Boton onPulsar={() => cliente.current?.reintentar()}>Volver a intentarlo</Boton>}
      >
        <Arte n={`emblema-${equipo}`} clase="emblema" />
        <h1>{SIN_SALA[sinSala][0]}</h1>
        <p>{SIN_SALA[sinSala][1]}</p>
      </Pantalla>
    );
  } else if (conexion === 'relevado') {
    contenido = (
      <Pantalla clase="portada" pie={<Boton onPulsar={() => cliente.current?.usarEsteMovil()}>Usar este móvil</Boton>}>
        <Arte n={`emblema-${equipo}`} clase="emblema" />
        <h1>Otro móvil ha tomado el relevo</h1>
        <p>Los {NOMBRE_EQUIPO[equipo].replace('Pastores', 'pastores')} están jugando desde otro móvil.</p>
      </Pantalla>
    );
  } else if (!datos) {
    contenido = (
      <Pantalla clase="portada">
        <Arte n={`emblema-${equipo}`} clase="emblema flota" />
        <h1>{NOMBRE_EQUIPO[equipo]}</h1>
        <p>Conectando…</p>
        {cortado && <p class="nota">{enLinea ? 'Comprobad que el móvil tiene internet.' : 'El móvil tiene que estar en la misma wifi que la tele.'}</p>}
      </Pantalla>
    );
  } else {
    const p = { recibidaEn: datos.recibidaEn, enviar };
    const x = datos.v;
    switch (x.pantalla) {
      case 'bienvenida': contenido = <Bienvenida {...p} v={x} />; break;
      case 'apuntar': contenido = <Apuntar {...p} v={x} aviso={aviso} />; break;
      case 'reparto': contenido = <Reparto {...p} v={x} />; break;
      case 'esperar': contenido = <Esperar {...p} v={x} />; break;
      case 'explicacion': contenido = <Explicacion {...p} v={x} />; break;
      case 'preparado': contenido = <Preparado {...p} v={x} />; break;
      case 'cuenta': contenido = <Cuenta {...p} v={x} />; break;
      case 'turno-juega': contenido = <TurnoJuega {...p} v={x} />; break;
      case 'turno-rival': contenido = <TurnoRival {...p} v={x} eventos={conexion === 'conectado' ? datos.eventos : SIN_EVENTOS} />; break;
      case 'pausa': contenido = <Pausa {...p} v={x} />; break;
      case 'resumen-juega': contenido = <ResumenJuega {...p} v={x} />; break;
      case 'resumen-rival': contenido = <ResumenRival {...p} v={x} />; break;
      case 'final': contenido = <Final {...p} v={x} />; break;
    }
  }

  const enPartida = conexion !== 'relevado' && !sinSala && !!v;
  // Durante el turno propio no hay cabecera: todo el sitio es para la palabra.
  const conCabecera = enPartida && v.pantalla !== 'turno-juega';
  const conMenu = conCabecera && v.esAnfitrion && !['bienvenida', 'apuntar'].includes(v.pantalla);

  return (
    <div class="movil" data-equipo={equipo} style={{
      // Arriba se oscurece: el brillo de la estrella del fondo ensuciaba los títulos.
      backgroundImage: `linear-gradient(180deg, rgb(7 14 44 / 0.96), rgb(7 14 44 / 0.9) 13%, rgb(7 14 44 / 0) 27%), url(${urlAsset(`fondo-movil-${equipo}`)})`,
    }}>
      {conCabecera && (
        <header class="cabecera">
          <Arte n={`emblema-${equipo}`} />
          <span>{NOMBRE_EQUIPO[equipo]}</span>
          {conMenu && <button type="button" class="boton madera" onClick={() => setMenu(true)}>Menú</button>}
        </header>
      )}
      {enPartida && v.puedeTomarAnfitrion && (
        <div class="relevo">
          <span>El otro móvil se ha desconectado.</span>
          <button type="button" class="boton oro" onClick={() => enviar({ tipo: 'anfitrion.tomar' })}>Tomar el control</button>
        </div>
      )}
      {contenido}
      {aviso && <div class="error" role="alert" key={aviso.n} onClick={() => setAviso(null)}>{aviso.texto}</div>}
      {menu && conMenu && (
        <div class="velo">
          <div class="dialogo panel-pergamino">
            <h2>¿Volver a los nombres?</h2>
            <p>Se borra la partida y los puntos. Los nombres se conservan.</p>
            <Boton clase="peligro" onPulsar={() => { setMenu(false); enviar({ tipo: 'partida.reiniciar' }); }}>Sí, reiniciar</Boton>
            <Boton clase="oro" onPulsar={() => setMenu(false)}>Seguir jugando</Boton>
          </div>
        </div>
      )}
      {conexion === 'conectando' && datos && !sinSala && (
        <div class={`velo corte ${cortado ? 'visible' : ''}`}>
          {cortado && (
            <div class="dialogo panel-pergamino">
              <h2>Sin conexión</h2>
              <p>Volviendo a conectar… La partida está guardada.</p>
              <p>{enLinea ? 'Comprobad que el móvil tiene internet.' : 'Comprobad que el móvil sigue en la wifi.'}</p>
              <Boton clase="oro" onPulsar={() => location.reload()}>Reintentar</Boton>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

prepararDispositivo();
render(<App />, document.getElementById('app')!);
