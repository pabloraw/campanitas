// IPs de la red local para los QR.
import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';

const DESCARTADAS = /^(lo$|docker|br-|veth|virbr|tun|tap|utun|wg|tailscale|zt|ppp|nordlynx|proton|vmnet|vboxnet|vethernet|virtualbox|vmware|cni|flannel|podman)/i;

function preferencia(nombre: string, ip: string): number {
  const interfaz = /^(wl|wi-?fi)/i.test(nombre) ? 0 : /^(en|eth)/i.test(nombre) ? 1 : 2;
  const rango = ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;
  return rango * 10 + interfaz;
}

export function ipsLocales(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces()): string[] {
  return Object.entries(interfaces)
    .filter(([nombre]) => !DESCARTADAS.test(nombre))
    .flatMap(([nombre, dirs]) => (dirs ?? [])
      .filter((d) => d.family === 'IPv4' && !d.internal && !d.address.startsWith('169.254.'))
      .map((d) => ({ ip: d.address, p: preferencia(nombre, d.address) })))
    .sort((a, b) => a.p - b.p)
    .map((x) => x.ip);
}
