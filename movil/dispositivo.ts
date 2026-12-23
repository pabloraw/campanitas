// Pantalla encendida, vibración y gestos del móvil.
import video64 from './despierto.mp4?inline';

/** Vibración suave; iOS no la tiene y se ignora. */
export function vibrar(patron: number | number[]) {
  // Antes del primer toque Chrome la bloquea y deja un error en la consola.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate?.(patron); } catch { /* sin vibración */ }
}

let video: HTMLVideoElement | null = null;
let cerrojo: WakeLockSentinel | null = null;
let pidiendo = false;

/** Con HTTPS, Wake Lock. Con HTTP local, un vídeo mínimo en bucle que arranca tras un toque. */
async function despertar() {
  if (document.visibilityState !== 'visible') return;
  if (window.isSecureContext && 'wakeLock' in navigator) {
    if (pidiendo || (cerrojo && !cerrojo.released)) return;
    pidiendo = true;
    try { cerrojo = await navigator.wakeLock.request('screen'); return; }
    catch { /* batería baja u otro motivo: se intenta con el vídeo */ }
    finally { pidiendo = false; }
  }
  if (!video) {
    video = document.createElement('video');
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');
    video.className = 'despierto';
    // El vídeo lleva una pista de audio en silencio: sin ella (o con muted) iOS apaga la pantalla igual.
    const bytes = Uint8Array.from(atob(video64.slice(video64.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    video.src = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    // Con `loop` algunos navegadores dejan bloquear la pantalla: se rebobina antes del final.
    video.addEventListener('timeupdate', () => { if (video!.currentTime > 2.5) video!.currentTime = 0.1; });
    video.addEventListener('ended', () => { void video!.play().catch(() => {}); });
    document.body.append(video);
  }
  if (video.paused) void video.play().catch(() => {});
}

export function prepararDispositivo() {
  // `click` y `touchend` cuentan como gesto del usuario para reproducir en iOS.
  document.addEventListener('click', () => void despertar(), true);
  document.addEventListener('touchend', () => void despertar(), true);
  document.addEventListener('visibilitychange', () => void despertar());
  // Sin zoom con dos dedos (Safari ignora user-scalable=no) ni menú al mantener pulsado.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => {
    if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
  });
}
