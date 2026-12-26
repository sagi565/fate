// ============================================================================
// Fate desktop — preload (sandboxed). Exposes a tiny, typed bridge to the web
// client as `window.fateDesktop` (see packages/client/src/core/fullscreen.ts).
// Only fullscreen control and LAN play (host address, found games, join/leave,
// firewall fix) cross the bridge; nothing else of Electron or Node.
// ============================================================================
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

contextBridge.exposeInMainWorld('fateDesktop', {
  platform: process.platform,
  isFullscreen: (): Promise<boolean> => ipcRenderer.invoke('fate:fullscreen:get'),
  setFullscreen: (on: boolean): Promise<boolean> => ipcRenderer.invoke('fate:fullscreen:set', !!on),
  onFullscreenChange(cb: (on: boolean) => void): () => void {
    const fn = (_e: IpcRendererEvent, on: boolean) => cb(!!on);
    ipcRenderer.on('fate:fullscreen', fn);
    return () => { ipcRenderer.removeListener('fate:fullscreen', fn); };
  },
  lan: {
    info: (): Promise<unknown> => ipcRenderer.invoke('fate:lan:info'),
    join: (address: string): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('fate:lan:join', String(address)),
    leave: (): Promise<{ ok: boolean }> => ipcRenderer.invoke('fate:lan:leave'),
    ownWorld: (): Promise<{ ok: boolean }> => ipcRenderer.invoke('fate:lan:own'),
    allowFirewall: (): Promise<boolean> => ipcRenderer.invoke('fate:lan:firewall'),
  },
});
