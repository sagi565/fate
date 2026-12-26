import { describe, expect, it } from 'vitest';
import { normalizeServerUrl, parseSettings, partitionFor, resolveLaunchConfig } from '../src/config';

describe('normalizeServerUrl', () => {
  it('turns user-typed addresses into websocket URLs on /ws', () => {
    expect(normalizeServerUrl('play.fate.gg')).toBe('wss://play.fate.gg/ws');
    expect(normalizeServerUrl('127.0.0.1:2567')).toBe('ws://127.0.0.1:2567/ws');
    expect(normalizeServerUrl('192.168.1.20:2567')).toBe('ws://192.168.1.20:2567/ws');
    expect(normalizeServerUrl('http://10.0.0.5:2567')).toBe('ws://10.0.0.5:2567/ws');
    expect(normalizeServerUrl('https://fate.gg')).toBe('wss://fate.gg/ws');
    expect(normalizeServerUrl('wss://fate.gg/game/ws')).toBe('wss://fate.gg/game/ws');
  });
  it('rejects empty and non-websocket input', () => {
    expect(normalizeServerUrl('')).toBeNull();
    expect(normalizeServerUrl('   ')).toBeNull();
    expect(normalizeServerUrl(undefined)).toBeNull();
    expect(normalizeServerUrl('ftp://fate.gg')).toBeNull();
  });
});

describe('parseSettings', () => {
  it('is lenient with broken or partial files', () => {
    expect(parseSettings('{oops')).toEqual({});
    expect(parseSettings('[]')).toEqual({});
    expect(parseSettings(null)).toEqual({});
    expect(parseSettings('{"serverUrl": 5, "fullscreen": true, "anthropicApiKey": "k"}')).toEqual({ fullscreen: true, anthropicApiKey: 'k' });
  });
});

describe('resolveLaunchConfig', () => {
  const base = '/appdata/Fate/data';
  it('runs the embedded server with app-data storage when there is no online world', () => {
    const c = resolveLaunchConfig([], {}, {}, base, '');
    expect(c).toMatchObject({ remoteUrl: null, dataDir: base, anthropicApiKey: null, devCommands: false, fullscreen: false });
  });
  it('prefers flag > env > settings', () => {
    const settings = { serverUrl: 'settings.example', anthropicApiKey: 'from-file', dataDir: '/s' };
    expect(resolveLaunchConfig([], {}, settings, base).remoteUrl).toBe('wss://settings.example/ws');
    expect(resolveLaunchConfig([], { FATE_SERVER_URL: 'env.example' }, settings, base).remoteUrl).toBe('wss://env.example/ws');
    expect(resolveLaunchConfig(['--server=flag.example'], { FATE_SERVER_URL: 'env.example' }, settings, base).remoteUrl).toBe('wss://flag.example/ws');
    expect(resolveLaunchConfig(['--server', 'flag2.example'], {}, settings, base).remoteUrl).toBe('wss://flag2.example/ws');
    expect(resolveLaunchConfig(['--local'], { FATE_SERVER_URL: 'env.example' }, settings, base).remoteUrl).toBeNull();
    expect(resolveLaunchConfig([], { ANTHROPIC_API_KEY: 'from-env' }, settings, base).anthropicApiKey).toBe('from-env');
    expect(resolveLaunchConfig([], {}, settings, base).anthropicApiKey).toBe('from-file');
    expect(resolveLaunchConfig([], {}, settings, base).aiEnv).toEqual({ ANTHROPIC_API_KEY: 'from-file' });
    expect(resolveLaunchConfig(['--data-dir=/flag'], { FATE_DATA_DIR: '/env' }, settings, base).dataDir).toBe('/flag');
    expect(resolveLaunchConfig([], { FATE_DATA_DIR: '/env' }, settings, base).dataDir).toBe('/env');
  });
});

describe('online world', () => {
  const at = (argv: string[], settings = {}) => resolveLaunchConfig(argv, {}, settings, '/d', 'fate.example');
  it('is where every copy of the game goes by default', () => {
    expect(at([])).toMatchObject({ remoteUrl: 'wss://fate.example/ws', online: true });
    expect(at([], { serverUrl: '' })).toMatchObject({ remoteUrl: 'wss://fate.example/ws', online: true });
  });
  it('gives way to an explicit choice', () => {
    expect(at([], { serverUrl: 'ws://192.168.1.5:2567/ws' })).toMatchObject({ remoteUrl: 'ws://192.168.1.5:2567/ws', online: false });
    expect(at(['--local'])).toMatchObject({ remoteUrl: null, online: false });
    expect(at([], { serverUrl: 'local' })).toMatchObject({ remoteUrl: null, online: false });
  });
  it('without an official server falls back to the embedded one', () => {
    expect(resolveLaunchConfig([], {}, {}, '/d', '')).toMatchObject({ remoteUrl: null, online: false });
  });
});

describe('AI provider settings', () => {
  it('reads free-provider keys from settings.json and lets the environment win', () => {
    const settings = parseSettings(JSON.stringify({
      GEMINI_API_KEY: ' gem ', GROQ_API_KEY: 'groq', OPENROUTER_API_KEY: '', FATE_AI_PROVIDERS: 'groq,gemini',
      FATE_OLLAMA_URL: 'http://127.0.0.1:11434/v1', UNRELATED: 'x',
    }));
    expect(settings.ai).toEqual({ GEMINI_API_KEY: 'gem', GROQ_API_KEY: 'groq', FATE_AI_PROVIDERS: 'groq,gemini', FATE_OLLAMA_URL: 'http://127.0.0.1:11434/v1' });
    const c = resolveLaunchConfig([], { GROQ_API_KEY: 'env-groq' }, settings, '/d');
    expect(c.aiEnv).toEqual({ GEMINI_API_KEY: 'gem', GROQ_API_KEY: 'env-groq', FATE_AI_PROVIDERS: 'groq,gemini', FATE_OLLAMA_URL: 'http://127.0.0.1:11434/v1' });
    expect(c.anthropicApiKey).toBeNull();
  });
});

describe('partitionFor', () => {
  it('gives every server its own persistent storage (login tokens are per server)', () => {
    expect(partitionFor(null)).toBe('persist:fate-local');
    expect(partitionFor('wss://play.fate.gg/ws')).toBe('persist:fate-play.fate.gg-443');
    expect(partitionFor('ws://127.0.0.1:2567/ws')).toBe('persist:fate-127.0.0.1-2567');
  });
});
