// ============================================================================
// Home-network play, desktop only: window.fateDesktop.lan (packages/desktop/src/preload.ts).
// The browser build has no bridge, so the title screen simply shows nothing.
// ============================================================================

export interface LanGame { name: string; host: string; port: number; url: string }
export interface LanInfo {
  /** This app's own server is open to the network. */
  hosting: boolean;
  port: number | null;
  /** Set when playing on a friend's server. */
  joinedUrl: string | null;
  /** Playing in the official online world. */
  online?: boolean;
  /** This version of the app knows an official online world. */
  hasOnline?: boolean;
  /** Characters made before the online world are saved on this PC. */
  hasOwnWorld?: boolean;
  pcName: string;
  /** This PC's addresses a friend can type (hosting only). */
  addresses: string[];
  /** Fate games announced on the network right now. */
  games: LanGame[];
}

interface LanBridge {
  info(): Promise<LanInfo>;
  join(address: string): Promise<{ ok: boolean; error?: string }>;
  /** Back to the default: the online world, or this PC's own when there is none. */
  leave(): Promise<{ ok: boolean }>;
  /** Play in this PC's own world (missing in older apps). */
  ownWorld?(): Promise<{ ok: boolean }>;
  allowFirewall(): Promise<boolean>;
}

export const lanBridge = (): LanBridge | undefined =>
  (window as unknown as { fateDesktop?: { lan?: LanBridge } }).fateDesktop?.lan;
