import { describe, expect, it } from 'vitest';
import { lanUrl, LAN_PORT } from '../src/lan';
import { resolveLaunchConfig } from '../src/config';

describe('lanUrl', () => {
  it('turns a typed LAN address into a websocket URL on the game port', () => {
    expect(lanUrl('192.168.1.23')).toBe(`ws://192.168.1.23:${LAN_PORT}/ws`);
    expect(lanUrl(' 10.0.0.7:3000 ')).toBe('ws://10.0.0.7:3000/ws');
    expect(lanUrl('DESKTOP-3I3HMN6')).toBe(`ws://desktop-3i3hmn6:${LAN_PORT}/ws`);
    expect(lanUrl('ws://192.168.1.23:2567/ws')).toBe('ws://192.168.1.23:2567/ws');
    expect(lanUrl('http://192.168.1.23')).toBe(`ws://192.168.1.23:${LAN_PORT}/ws`);
  });
  it('rejects junk', () => {
    expect(lanUrl('')).toBeNull();
    expect(lanUrl('ftp://x')).toBeNull();
  });
});

describe('lan launch option', () => {
  it('is on by default and can be turned off', () => {
    expect(resolveLaunchConfig([], {}, {}, '/d').lan).toBe(true);
    expect(resolveLaunchConfig(['--no-lan'], {}, {}, '/d').lan).toBe(false);
    expect(resolveLaunchConfig([], { FATE_LAN: '0' }, {}, '/d').lan).toBe(false);
    expect(resolveLaunchConfig([], {}, { lan: false }, '/d').lan).toBe(false);
  });
});
