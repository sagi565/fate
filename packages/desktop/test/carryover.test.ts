import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { carryOver } from '../src/carryover';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'fate-carry-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));
const put = (p: string, s: string) => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), s); };
const get = (p: string) => readFileSync(join(root, p), 'utf8');

describe('saves after a rename', () => {
  it('copies characters, settings and logins, and leaves the original alone', () => {
    put('Fate/data/characters.json', '{"a":1}'); put('Fate/settings.json', '{"lan":true}');
    put('Fate/Partitions/fate-local/Local Storage/leveldb/000003.log', 'token'); put('Fate/Partitions/fate-local/Local Storage/leveldb/LOCK', '');
    put('Fate/logs/server.log', 'old');
    expect(carryOver(root, 'Godname', ['Fate'])).toBe(join(root, 'Godname'));
    expect(get('Godname/data/characters.json')).toBe('{"a":1}');
    expect(get('Godname/settings.json')).toBe('{"lan":true}');
    expect(get('Godname/Partitions/fate-local/Local Storage/leveldb/000003.log')).toBe('token');
    expect(existsSync(join(root, 'Godname/logs'))).toBe(false);
    expect(existsSync(join(root, 'Godname.copying'))).toBe(false);
    expect(get('Fate/data/characters.json')).toBe('{"a":1}');
  });

  it('copies once: later progress is never overwritten', () => {
    put('Fate/data/characters.json', 'old'); put('Godname/data/characters.json', 'new');
    carryOver(root, 'Godname', ['Fate']);
    expect(get('Godname/data/characters.json')).toBe('new');
  });

  it('fills a folder that exists but holds no saves, and prefers the newest former name', () => {
    put('Fate/settings.json', 'older'); put('Godname/settings.json', 'newer'); mkdirSync(join(root, 'Third'));
    carryOver(root, 'Third', ['Godname', 'Fate']);
    expect(get('Third/settings.json')).toBe('newer');
  });

  it('starts clean for a new player', () => {
    expect(carryOver(root, 'Godname', ['Fate'])).toBe(join(root, 'Godname'));
    expect(existsSync(join(root, 'Godname'))).toBe(true);
  });

  it('plays from the old folder when the copy cannot be made', () => {
    put('Fate/settings.json', '{}'); put('Godname', 'a file is in the way');
    expect(carryOver(root, 'Godname', ['Fate'])).toBe(join(root, 'Fate'));
  });
});
