// ============================================================================
// Fate desktop — Electron main process.
//
//  1. Reads settings.json from the app data folder (%APPDATA%\<game name> on Windows),
//     the command line and the environment (see config.ts).
//  2. Joins the online world (online.ts) or the configured server; without one, starts the embedded game server
//     (dist/server/fate-server.mjs) as a child process running on Electron's own
//     Node (ELECTRON_RUN_AS_NODE), saving into <app data>/data. By default it is
//     open to the home network on port 2567 so a friend can join (see lan.ts);
//     "lan": false keeps it on a free 127.0.0.1 port.
//  3. Serves the built web client from fate://app/ (a stable origin, so the login
//     token in localStorage survives restarts) and points it at the server with
//     the client's `?server=` hook (packages/client/src/net/client.ts).
//  4. On quit, asks the server to save and exit before the app goes away.
// ============================================================================
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, screen, session, shell, type Session } from 'electron';
import { fork, type ChildProcess } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync, type WriteStream } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { AI_ENV_KEYS, parseSettings, partitionFor, resolveLaunchConfig, SETTINGS_TEMPLATE, type DesktopSettings, type LaunchConfig } from './config';
import { allowFirewall, foundGames, LAN_BEACON_PORT, LAN_PORT, lanAddresses, lanUrl, startLan, stopLan } from './lan';
import { ONLINE_SERVER } from './online';
import { hostname } from 'node:os';
import { FORMER_GAME_NAMES, GAME_NAME } from '../../shared/src/brand';
import { carryOver } from './carryover';

const APP_SCHEME = 'fate';
const APP_ORIGIN = `${APP_SCHEME}://app`;
const DEFAULT_SIZE = { width: 1280, height: 720 };
const MIN_SIZE = { width: 960, height: 540 };
const SERVER_BOOT_TIMEOUT_MS = 30_000;
const SERVER_STOP_TIMEOUT_MS = 10_000;

app.setName(GAME_NAME);
// An explicit --user-data-dir (tests) wins; otherwise the folder follows the game's name, old saves included.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', carryOver(app.getPath('appData'), GAME_NAME, FORMER_GAME_NAMES));
if (process.platform === 'win32') app.setAppUserModelId('gg.fate.desktop');

// Must happen before `ready`: the client origin behaves like https (storage, fetch, workers).
protocol.registerSchemesAsPrivileged([{
  scheme: APP_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true, codeCache: true },
}]);

// ---- paths -----------------------------------------------------------------------
/** Packaged: resources/{client,server}. Dev: the monorepo build outputs. */
const resourcesRoot = app.isPackaged ? process.resourcesPath : join(__dirname, '..');
const clientDir = app.isPackaged ? join(resourcesRoot, 'client') : join(__dirname, '../../client/dist');
const serverScript = join(resourcesRoot, app.isPackaged ? 'server' : 'dist/server', 'fate-server.mjs');
const preloadPath = join(__dirname, 'preload.cjs');
const iconPath = join(resourcesRoot, app.isPackaged ? 'icon.png' : 'build/icon.png');
const userDir = app.getPath('userData');
const settingsPath = join(userDir, 'settings.json');
const logDir = join(userDir, 'logs');

// ---- settings ----------------------------------------------------------------------
function loadSettings(): DesktopSettings {
  try {
    if (!existsSync(settingsPath)) {
      mkdirSync(userDir, { recursive: true });
      writeFileSync(settingsPath, `${JSON.stringify(SETTINGS_TEMPLATE, null, 2)}\n`);
    }
    return parseSettings(readFileSync(settingsPath, 'utf8'));
  } catch {
    return {};
  }
}

function saveSettings(patch: Partial<DesktopSettings>): void {
  try {
    const current = existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf8')) as Record<string, unknown> : {};
    writeFileSync(settingsPath, `${JSON.stringify({ ...current, ...patch }, null, 2)}\n`);
  } catch { /* settings are a convenience; never fail the game over them */ }
}

// ---- embedded server -----------------------------------------------------------------
let serverProc: ChildProcess | null = null;
let serverLog: WriteStream | null = null;
let quitting = false;

function startEmbeddedServer(cfg: LaunchConfig): Promise<number> {
  mkdirSync(cfg.dataDir, { recursive: true });
  mkdirSync(logDir, { recursive: true });
  serverLog = createWriteStream(join(logDir, 'server.log'), { flags: 'w' });

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    FATE_PORT: cfg.lan ? String(LAN_PORT) : '0',
    FATE_PORT_FALLBACK: '1',
    FATE_HOST: cfg.lan ? '0.0.0.0' : '127.0.0.1',
    FATE_DATA_DIR: cfg.dataDir,
    FATE_DEV: cfg.devCommands ? '1' : '0',
  };
  // AI provider keys and knobs: exactly what resolveLaunchConfig collected (env > settings.json)
  for (const k of AI_ENV_KEYS) {
    const v = cfg.aiEnv[k];
    if (v) env[k] = v; else delete env[k];
  }

  const child = fork(serverScript, [], {
    execPath: process.execPath,
    env,
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    windowsHide: true,
  });
  serverProc = child;
  child.stdout?.on('data', (d: Buffer) => { serverLog?.write(d); if (!app.isPackaged) process.stdout.write(d); });
  child.stderr?.on('data', (d: Buffer) => { serverLog?.write(d); if (!app.isPackaged) process.stderr.write(d); });

  return new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The game server did not start in time.')), SERVER_BOOT_TIMEOUT_MS);
    child.on('message', (msg: { type?: string; port?: number; message?: string }) => {
      if (msg?.type === 'ready' && typeof msg.port === 'number') { clearTimeout(timer); resolve(msg.port); }
      else if (msg?.type === 'error') { clearTimeout(timer); reject(new Error(msg.message ?? 'server error')); }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      serverProc = null;
      if (quitting) return;
      reject(new Error(`The game server exited (code ${code}).`));
      if (app.isReady()) {
        dialog.showErrorBox(GAME_NAME, `The game server stopped unexpectedly (code ${code}).\nLog: ${join(logDir, 'server.log')}`);
        app.exit(1);
      }
    });
  });
}

function stopEmbeddedServer(): Promise<void> {
  const child = serverProc;
  if (!child || child.exitCode !== null) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => { child.kill(); resolve(); }, SERVER_STOP_TIMEOUT_MS);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    try { child.send({ type: 'shutdown' }); } catch { child.kill(); }
  });
}

// ---- client protocol -------------------------------------------------------------------
/** The online world's web client when it is reachable: every update reaches players without a new EXE. */
async function onlineClient(cfg: LaunchConfig): Promise<string | null> {
  if (!cfg.online || !cfg.remoteUrl) return null;
  const base = new URL(cfg.remoteUrl.replace(/^ws/, 'http')).origin;
  try {
    // The server sleeps while nobody plays and needs some seconds to wake up.
    const res = await net.fetch(`${base}/`, { signal: AbortSignal.timeout(20_000), cache: 'no-cache' });
    return res.ok && (await res.text()).includes('id="game"') ? base : null;
  } catch {
    return null; // offline or restarting: the bundled client shows "Reaching for the realm…" and retries
  }
}

/** The page always lives at fate://app (same login storage), wherever its files come from. */
function serveClient(ses: Session, onlineBase: string | null): void {
  if (ses.protocol.isProtocolHandled(APP_SCHEME)) return;
  ses.protocol.handle(APP_SCHEME, async (request) => {
    const { pathname } = new URL(request.url);
    if (onlineBase) {
      try {
        const res = await ses.fetch(onlineBase + pathname);
        if (res.ok) return res;
      } catch { /* fall back to the bundled files */ }
    }
    let rel = decodeURIComponent(pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    let file = normalize(join(clientDir, rel));
    if (!file.startsWith(clientDir + sep)) return new Response('Forbidden', { status: 403 });
    if (!existsSync(file)) {
      if (extname(rel)) return new Response('Not found', { status: 404 });
      file = join(clientDir, 'index.html'); // SPA fallback
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

// ---- window ------------------------------------------------------------------------------
let win: BrowserWindow | null = null;

function createWindow(cfg: LaunchConfig, settings: DesktopSettings, wsUrl: string, onlineBase: string | null): void {
  const ses = session.fromPartition(partitionFor(cfg.remoteUrl));
  serveClient(ses, onlineBase);

  const saved = settings.window;
  // Only restore a position that is still on a connected monitor.
  const onScreen = saved?.x !== undefined && saved?.y !== undefined && screen.getAllDisplays().some(({ workArea: a }) =>
    saved.x! + 64 > a.x && saved.x! < a.x + a.width - 64 && saved.y! >= a.y - 8 && saved.y! < a.y + a.height - 64);
  win = new BrowserWindow({
    title: GAME_NAME,
    width: Math.max(MIN_SIZE.width, saved?.width ?? DEFAULT_SIZE.width),
    height: Math.max(MIN_SIZE.height, saved?.height ?? DEFAULT_SIZE.height),
    ...(onScreen ? { x: saved!.x, y: saved!.y } : { center: true }),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    useContentSize: true,
    backgroundColor: '#07060c',
    show: false,
    autoHideMenuBar: true,
    fullscreen: cfg.fullscreen,
    icon: existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      session: ses,
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
      devTools: cfg.devtools || !app.isPackaged,
      // fate://app is a secure origin; this lets it join plain ws:// LAN servers too.
      allowRunningInsecureContent: true,
    },
  });
  if (saved?.maximized) win.maximize();
  win.setMenu(null);

  // Fullscreen: F11 / Alt+Enter (below) or the in-game Settings toggle (preload bridge).
  // Borderless fullscreen on the current monitor; the client rescales to any resolution.
  const syncFullscreen = () => {
    if (!win) return;
    const on = win.isFullScreen();
    saveSettings({ fullscreen: on });
    win.webContents.send('fate:fullscreen', on);
  };
  win.on('enter-full-screen', syncFullscreen);
  win.on('leave-full-screen', syncFullscreen);

  win.on('page-title-updated', (e) => e.preventDefault());
  win.once('ready-to-show', () => { win?.show(); win?.focus(); });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !win) return;
    const toggleFs = input.key === 'F11' || (input.alt && input.key === 'Enter');
    if (toggleFs) {
      event.preventDefault();
      if (!input.isAutoRepeat) win.setFullScreen(!win.isFullScreen());
    } else if (input.key === 'F12' && (cfg.devtools || !app.isPackaged)) {
      event.preventDefault();
      win.webContents.toggleDevTools();
    } else if (input.key === 'F5' && input.control) {
      event.preventDefault();
      win.webContents.reloadIgnoringCache();
    }
  });

  // Links leave the game for the default browser; the game page never navigates away.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(APP_ORIGIN)) { e.preventDefault(); if (/^https?:/i.test(url)) void shell.openExternal(url); }
  });

  win.on('close', () => {
    if (!win) return;
    // Sizes are stored as content size (the window is created with useContentSize).
    const outer = win.getBounds();
    const inner = win.getContentBounds();
    const b = win.getNormalBounds();
    const width = b.width - (outer.width - inner.width);
    const height = b.height - (outer.height - inner.height);
    if (!win.isFullScreen()) saveSettings({ window: { width, height, x: b.x, y: b.y, maximized: win.isMaximized() } });
  });
  win.on('closed', () => { win = null; });

  void win.loadURL(`${APP_ORIGIN}/?server=${encodeURIComponent(wsUrl)}`);
  if (process.env.FATE_SMOKE_SCREENSHOT) smokeCapture(win, process.env.FATE_SMOKE_SCREENSHOT);
}

/** Test hook (FATE_SMOKE_SCREENSHOT=<file.png>): capture the window once the game has rendered, then quit. */
function smokeCapture(w: BrowserWindow, file: string): void {
  w.webContents.once('did-finish-load', () => {
    setTimeout(() => {
      void w.webContents.capturePage().then((img) => {
        writeFileSync(file, img.toPNG());
        console.log(`[desktop] smoke screenshot ${file} (${img.getSize().width}x${img.getSize().height})`);
        app.quit();
      });
    }, Number(process.env.FATE_SMOKE_DELAY_MS ?? 6000));
  });
}

// Fullscreen bridge for the client (packages/desktop/src/preload.ts).
ipcMain.handle('fate:fullscreen:get', () => win?.isFullScreen() ?? false);
ipcMain.handle('fate:fullscreen:set', (_e, on: unknown) => {
  if (!win) return false;
  if (win.isFullScreen() !== !!on) win.setFullScreen(!!on);
  return !!on;
});

// LAN bridge for the title screen (packages/client/src/core/lan.ts).
let lanState: { hosting: boolean; port: number | null; joinedUrl: string | null; online: boolean } = { hosting: false, port: null, joinedUrl: null, online: false };

function relaunch(): void {
  const args = process.argv.slice(1).filter((a) => !/^--(server|local)(=|$)/.test(a));
  const portable = process.env.PORTABLE_EXECUTABLE_FILE;
  app.relaunch(portable ? { execPath: portable, args } : { args });
  app.quit(); // before-quit saves the embedded server first
}

ipcMain.handle('fate:lan:info', () => ({
  hosting: lanState.hosting,
  port: lanState.port,
  joinedUrl: lanState.joinedUrl,
  online: lanState.online,
  hasOnline: ONLINE_SERVER !== '',
  hasOwnWorld: existsSync(join(userDir, 'data', 'characters.json')),
  pcName: hostname(),
  addresses: lanState.hosting ? lanAddresses().map((a) => a.address) : [],
  games: foundGames().map(({ name, host, port, url }) => ({ name, host, port, url })),
}));
ipcMain.handle('fate:lan:join', (_e, address: unknown) => {
  const url = lanUrl(String(address ?? ''));
  if (!url) return { ok: false, error: 'That address does not look right.' };
  saveSettings({ serverUrl: url });
  setTimeout(relaunch, 50);
  return { ok: true, url };
});
ipcMain.handle('fate:lan:leave', () => {
  saveSettings({ serverUrl: '' });
  setTimeout(relaunch, 50);
  return { ok: true };
});
ipcMain.handle('fate:lan:own', () => {
  saveSettings({ serverUrl: 'local' });
  setTimeout(relaunch, 50);
  return { ok: true };
});
ipcMain.handle('fate:lan:firewall', () => allowFirewall(process.execPath, { tcp: lanState.port ?? LAN_PORT, udp: LAN_BEACON_PORT }));

// ---- lifecycle ------------------------------------------------------------------------------
async function boot(): Promise<void> {
  Menu.setApplicationMenu(null);
  const settings = loadSettings();
  const cfg = resolveLaunchConfig(process.argv.slice(1), process.env, settings, join(userDir, 'data'));

  if (!existsSync(join(clientDir, 'index.html'))) {
    dialog.showErrorBox(GAME_NAME, `The game client was not found at\n${clientDir}\n\nRun "npm run build" first.`);
    app.exit(1);
    return;
  }

  let wsUrl: string;
  if (cfg.remoteUrl) {
    wsUrl = cfg.remoteUrl;
    lanState = { hosting: false, port: null, joinedUrl: cfg.remoteUrl, online: cfg.online };
    startLan(null);
  } else {
    try {
      const port = await startEmbeddedServer(cfg);
      wsUrl = `ws://127.0.0.1:${port}/ws`;
      lanState = { hosting: cfg.lan, port: cfg.lan ? port : null, joinedUrl: null, online: false };
      startLan(cfg.lan ? port : null);
    } catch (err) {
      dialog.showErrorBox(GAME_NAME, `Could not start the game server.\n\n${err instanceof Error ? err.message : String(err)}\n\nLog: ${join(logDir, 'server.log')}`);
      app.exit(1);
      return;
    }
  }
  createWindow(cfg, settings, wsUrl, await onlineClient(cfg));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(boot).catch((err: unknown) => {
    dialog.showErrorBox(GAME_NAME, String(err));
    app.exit(1);
  });

  app.on('window-all-closed', () => app.quit());

  // Give the embedded server time to save every character before the process goes away.
  app.on('before-quit', (event) => {
    if (quitting || !serverProc) return;
    event.preventDefault();
    quitting = true;
    stopLan();
    void stopEmbeddedServer().finally(() => {
      serverLog?.end();
      app.quit();
    });
  });
}
