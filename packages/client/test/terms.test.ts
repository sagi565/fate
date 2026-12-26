import { describe, expect, it } from 'vitest';
import { TERMS } from '../src/ui/screens/terms';

describe('terms of service', () => {
  it('states the age rule, the AI, and what is sent to Google', () => {
    const all = TERMS.flat().join(' ');
    expect(all).toMatch(/18 or older/);
    expect(all).toMatch(/artificial intelligence \(Google Gemini\)/);
    expect(all).toMatch(/names players type are sent to Google/);
  });
});
