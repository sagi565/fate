// ============================================================================
// Home-network (LAN) play for the desktop app.
//
//  * The embedded server listens on every interface (0.0.0.0) on a fixed port
//    (LAN_PORT, falls back to any free port), so friends on the same Wi-Fi can join.
//  * A tiny UDP beacon (LAN_BEACON_PORT) announces "a Fate game is here" every
//    couple of seconds; every running Fate app listens for it, so the friend's
//    title screen lists the host's game without typing anything.
//  * Joining a game just stores serverUrl in settings.json and relaunches.
//  * allowFirewall() adds Windows Firewall rules (one UAC prompt), for networks
//    marked "Public", where Windows' own first-run prompt doesn't open the port.
// ============================================================================
import { FORMER_GAME_NAMES, GAME_NAME } from '../../shared/src/brand';
import { createSocket, type Socket } from 'node:dgram';
import { spawn } from 'node:child_process';
import { hostname, networkInterfaces, tmpdir } from 'node:os';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const LAN_PORT = 2567;
export const LAN_BEACON_PORT = 2568;
const BEACON_EVERY_MS = 2000;
const GAME_TTL_MS = 7000;

export interface LanAddress { address: string; iface: string; broadcast: string }
export interface LanGame { host: string; name: string; port: number; url: string; lastSeen: number }

/** Interface names of virtual adapters a friend can't reach (Hyper-V, WSL, VPNs, VMs). */
const VIRTUAL = /vethernet|virtualbox|vmware|hyper-v|wsl|docker|loopback|tailscale|zerotier|hamachi|vpn|tap-|tun/i;

function isPrivate(ip: string): boolean {
  return /^10\./.test(ip) || /^192\.168\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
}

function broadcastOf(ip: string, mask: string): string {
  const a = ip.split('.').map(Number);
  const m = mask.split('.').map(Number);
  return a.map((x, i) => (x & m[i]!) | (~m[i]! & 255)).join('.');
}

/** This PC's addresses a friend on the same network can use, best first. */
export function lanAddresses(): LanAddress[] {
  const out: LanAddress[] = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const n of list ?? []) {
      if (n.family !== 'IPv4' || n.internal || !isPrivate(n.address)) continue;
      out.push({ address: n.address, iface: name, broadcast: broadcastOf(n.address, n.netmask) });
    }
  }
  const score = (a: LanAddress) => (VIRTUAL.test(a.iface) ? 10 : 0) + (a.address.startsWith('192.168.') ? 0 : a.address.startsWith('10.') ? 1 : 2);
  return out.sort((a, b) => score(a) - score(b));
}

/** Turn what a friend typed ("192.168.1.5", "192.168.1.5:2567", "ws://…") into a websocket URL. */
export function lanUrl(input: string): string | null {
  let raw = input.trim();
  if (!raw) return null;
  if (!/^[a-z]+:\/\//i.test(raw)) {
    if (!/:\d+$/.test(raw)) raw += `:${LAN_PORT}`;
    raw = `ws://${raw}`;
  }
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:') u.protocol = 'ws:';
    if (u.protocol === 'https:') u.protocol = 'wss:';
    if (u.protocol !== 'ws:' && u.protocol !== 'wss:') return null;
    if (!u.port && u.protocol === 'ws:') u.port = String(LAN_PORT);
    if (u.pathname === '' || u.pathname === '/') u.pathname = '/ws';
    return u.toString();
  } catch {
    return null;
  }
}

// ---- beacon + discovery ---------------------------------------------------------------
let sock: Socket | null = null;
let beaconTimer: NodeJS.Timeout | null = null;
const games = new Map<string, LanGame>();

/** Listen for other Fate games on the network (always) and, with a port, announce ours. */
export function startLan(hostPort: number | null): void {
  if (sock) return;
  const s = createSocket({ type: 'udp4', reuseAddr: true });
  sock = s;
  s.on('error', () => { /* discovery is best effort; typing the address still works */ });
  s.on('message', (buf, rinfo) => {
    try {
      const m = JSON.parse(buf.toString('utf8')) as { fate?: number; name?: string; port?: number };
      if (m.fate !== 1 || typeof m.port !== 'number') return;
      if (lanAddresses().some((a) => a.address === rinfo.address)) return; // ourselves
      const url = `ws://${rinfo.address}:${m.port}/ws`;
      games.set(url, { host: rinfo.address, name: String(m.name ?? rinfo.address).slice(0, 40), port: m.port, url, lastSeen: Date.now() });
    } catch { /* not ours */ }
  });
  s.bind(LAN_BEACON_PORT, () => {
    try { s.setBroadcast(true); } catch { /* ignore */ }
    if (hostPort === null) return;
    const send = () => {
      const msg = Buffer.from(JSON.stringify({ fate: 1, name: hostname(), port: hostPort }));
      const targets = new Set(['255.255.255.255', ...lanAddresses().map((a) => a.broadcast)]);
      for (const t of targets) s.send(msg, LAN_BEACON_PORT, t, () => {});
    };
    send();
    beaconTimer = setInterval(send, BEACON_EVERY_MS);
  });
}

export function stopLan(): void {
  if (beaconTimer) clearInterval(beaconTimer);
  beaconTimer = null;
  try { sock?.close(); } catch { /* ignore */ }
  sock = null;
}

export function foundGames(): LanGame[] {
  const now = Date.now();
  for (const [k, g] of games) if (now - g.lastSeen > GAME_TTL_MS) games.delete(k);
  return [...games.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ---- Windows Firewall -------------------------------------------------------------------
/**
 * Add inbound allow rules for the game (by program and by port, every network profile),
 * after removing any "block" rules Windows made if its first-run prompt was dismissed.
 * Runs elevated: Windows shows one UAC prompt. Resolves true if the user approved.
 */
export function allowFirewall(exePath: string, ports: { tcp: number; udp: number }): Promise<boolean> {
  if (process.platform !== 'win32') return Promise.resolve(true);
  const cmd = [
    '@echo off',
    `netsh advfirewall firewall delete rule name=all program="${exePath}" >nul 2>&1`,
    ...[GAME_NAME, ...FORMER_GAME_NAMES].flatMap((n) => ['LAN', 'LAN game port', 'LAN discovery'].map((r) => `netsh advfirewall firewall delete rule name="${n} ${r}" >nul 2>&1`)),
    `netsh advfirewall firewall add rule name="${GAME_NAME} LAN" dir=in action=allow program="${exePath}" enable=yes profile=any`,
    `netsh advfirewall firewall add rule name="${GAME_NAME} LAN game port" dir=in action=allow protocol=TCP localport=${ports.tcp} enable=yes profile=any`,
    `netsh advfirewall firewall add rule name="${GAME_NAME} LAN discovery" dir=in action=allow protocol=UDP localport=${ports.udp} enable=yes profile=any`,
  ].join('\r\n');
  const file = join(tmpdir(), 'fate-firewall.cmd');
  writeFileSync(file, `${cmd}\r\n`);
  return new Promise((resolve) => {
    const ps = spawn('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command',
      `try { $p = Start-Process -FilePath '${file.replace(/'/g, "''")}' -Verb RunAs -WindowStyle Hidden -Wait -PassThru; exit $p.ExitCode } catch { exit 5 }`,
    ], { windowsHide: true });
    ps.on('exit', (code) => resolve(code === 0));
    ps.on('error', () => resolve(false));
  });
}
