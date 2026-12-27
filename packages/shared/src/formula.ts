// ============================================================================
// Small formulas written by the AI: "lerp(0, tx, u) + sin(t*9)*12". They are read
// by this parser and by nothing else: numbers, the names below, arithmetic and the
// functions below. There is no way from a formula to anything outside of it, and
// its length bounds its cost. A result is always a finite number.
// ============================================================================
export const VARS = ['t', 'u', 'i', 'n', 'r', 'q', 'tx', 'ty', 'cx', 'cy', 'px', 'py', 'life'] as const;
export type VarName = typeof VARS[number];
export type Vars = Float64Array;
export interface Formula { (v: Vars): number; /** How many steps working it out takes. */ size?: number }

const MAX_CHARS = 220, MAX_NODES = 90, MAX_DEPTH = 24, HUGE = 1e6;
const CONST: Record<string, number> = { pi: Math.PI, tau: Math.PI * 2, e: Math.E };
const clamp = (v: number, a: number, b: number): number => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));
const wave = (x: number): number => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
const FN: Record<string, { n: [number, number]; f: (...a: number[]) => number }> = {
  sin: { n: [1, 1], f: Math.sin }, cos: { n: [1, 1], f: Math.cos }, tan: { n: [1, 1], f: Math.tan }, atan2: { n: [2, 2], f: Math.atan2 },
  abs: { n: [1, 1], f: Math.abs }, sqrt: { n: [1, 1], f: (x) => Math.sqrt(Math.max(0, x)) }, exp: { n: [1, 1], f: (x) => Math.exp(Math.min(20, x)) }, sign: { n: [1, 1], f: Math.sign },
  floor: { n: [1, 1], f: Math.floor }, ceil: { n: [1, 1], f: Math.ceil }, round: { n: [1, 1], f: Math.round }, fract: { n: [1, 1], f: (x) => x - Math.floor(x) },
  min: { n: [1, 8], f: Math.min }, max: { n: [1, 8], f: Math.max }, pow: { n: [2, 2], f: (a, b) => Math.pow(a, clamp(b, -12, 12)) }, mod: { n: [2, 2], f: (a, b) => (b ? a - b * Math.floor(a / b) : 0) },
  clamp: { n: [1, 3], f: (x, a = 0, b = 1) => clamp(x, a, b) }, lerp: { n: [3, 3], f: (a, b, k) => a + (b - a) * k }, mix: { n: [3, 3], f: (a, b, k) => a + (b - a) * k },
  step: { n: [2, 2], f: (edge, x) => (x >= edge ? 1 : 0) }, if: { n: [3, 3], f: (c, a, b) => (c ? a : b) },
  smooth: { n: [1, 3], f: (a, b, x) => { const k = b === undefined || x === undefined ? clamp(a, 0, 1) : clamp((x - a) / (b - a || 1), 0, 1); return k * k * (3 - 2 * k); } },
  easein: { n: [1, 1], f: (x) => { const k = clamp(x, 0, 1); return k * k * k; } }, easeout: { n: [1, 1], f: (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3) },
  bounce: { n: [1, 1], f: (x) => Math.abs(Math.sin(clamp(x, 0, 1) * Math.PI * 2.5)) * (1 - clamp(x, 0, 1)) }, noise: { n: [1, 1], f: (x) => { const i = Math.floor(x), k = x - i, s = k * k * (3 - 2 * k); return (wave(i) * (1 - s) + wave(i + 1) * s) * 2 - 1; } },
  rand: { n: [1, 1], f: wave },
};
FN.smoothstep = FN.smooth!; FN.random = FN.rand!; FN.out = FN.easeout!; FN.in = FN.easein!;
const one = (f: (k: number) => number): { n: [number, number]; f: (x: number) => number } => ({ n: [1, 1], f: (x) => f(clamp(x, 0, 1)) });
FN.inout = one((k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2));
FN.back = one((k) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2));
FN.elastic = one((k) => (k === 0 || k === 1 ? k : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * 2.0944) + 1));
FN.tri = { n: [1, 1], f: (x) => 1 - Math.abs((x - 2 * Math.floor(x / 2)) - 1) }; // 0 up to 1 and back, every 2
export const FUNCTION_NAMES = ['sin', 'cos', 'atan2', 'abs', 'sqrt', 'pow', 'mod', 'floor', 'min', 'max', 'clamp', 'lerp', 'smooth', 'easein', 'easeout', 'bounce', 'noise', 'rand', 'if'] as const;

/** Read a formula. Throws an Error with a short reason when it is not one. */
export function parseFormula(source: string | number): Formula {
  if (typeof source === 'number') { const c = Number.isFinite(source) ? clamp(source, -HUGE, HUGE) : 0; return () => c; }
  const s = source.toLowerCase().replace(/math\./g, '').replace(/\*\*/g, '^').trim();
  if (!s) throw new Error('empty formula');
  if (s.length > MAX_CHARS) throw new Error('formula too long');
  const tokens = s.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[a-z_][a-z_0-9]*|<=|>=|==|!=|&&|\|\||[-+*/%^()<>,?:!]|\S/g) ?? [];
  let at = 0, nodes = 0, depth = 0;
  const peek = (): string | undefined => tokens[at];
  const take = (t: string): boolean => (tokens[at] === t ? (at++, true) : false);
  const need = (t: string): void => { if (!take(t)) throw new Error(`expected ${t} near "${tokens.slice(Math.max(0, at - 2), at + 2).join(' ')}"`); };
  const node = (f: Formula): Formula => { if (++nodes > MAX_NODES) throw new Error('formula too complex'); return f; };
  const LEVELS: Record<string, (a: Formula, b: Formula) => Formula>[] = [
    { '||': (a, b) => (v) => (a(v) || b(v) ? 1 : 0) }, { '&&': (a, b) => (v) => (a(v) && b(v) ? 1 : 0) },
    { '<': (a, b) => (v) => (a(v) < b(v) ? 1 : 0), '>': (a, b) => (v) => (a(v) > b(v) ? 1 : 0), '<=': (a, b) => (v) => (a(v) <= b(v) ? 1 : 0), '>=': (a, b) => (v) => (a(v) >= b(v) ? 1 : 0), '==': (a, b) => (v) => (a(v) === b(v) ? 1 : 0), '!=': (a, b) => (v) => (a(v) !== b(v) ? 1 : 0) },
    { '+': (a, b) => (v) => a(v) + b(v), '-': (a, b) => (v) => a(v) - b(v) },
    { '*': (a, b) => (v) => a(v) * b(v), '/': (a, b) => (v) => { const d = b(v); return d ? a(v) / d : 0; }, '%': (a, b) => (v) => { const d = b(v); return d ? a(v) % d : 0; } },
  ];
  const binary = (level: number): Formula => {
    if (level >= LEVELS.length) return unary();
    let left = binary(level + 1);
    for (;;) {
      const op = peek(), make = op !== undefined && Object.prototype.hasOwnProperty.call(LEVELS[level]!, op) ? LEVELS[level]![op] : undefined;
      if (!make) return left;
      at++;
      left = node(make(left, binary(level + 1)));
    }
  };
  const expr = (): Formula => {
    if (++depth > MAX_DEPTH) throw new Error('formula too deep');
    const c = binary(0);
    let out = c;
    if (take('?')) { const a = expr(); need(':'); const b = expr(); out = node((v) => (c(v) ? a(v) : b(v))); }
    depth--;
    return out;
  };
  const unary = (): Formula => {
    if (++depth > MAX_DEPTH) throw new Error('formula too deep');
    let out: Formula;
    if (take('-')) { const a = unary(); out = node((v) => -a(v)); }
    else if (take('+')) out = unary();
    else if (take('!')) { const a = unary(); out = node((v) => (a(v) ? 0 : 1)); }
    else { out = atom(); if (take('^')) { const a = out, b = unary(); out = node((v) => Math.pow(a(v), clamp(b(v), -12, 12))); } }
    depth--;
    return out;
  };
  const atom = (): Formula => {
    const tk = tokens[at++];
    if (tk === undefined) throw new Error('formula ends too early');
    if (tk === '(') { const a = expr(); need(')'); return a; }
    if (/^[\d.]/.test(tk)) { const c = Number(tk); if (!Number.isFinite(c)) throw new Error(`bad number ${tk}`); return node(() => c); }
    if (/^[a-z_]/.test(tk)) {
      if (peek() === '(') {
        const fn = Object.prototype.hasOwnProperty.call(FN, tk) ? FN[tk]! : undefined;
        if (!fn) throw new Error(`unknown function ${tk}`);
        at++;
        const args: Formula[] = [];
        if (!take(')')) { do args.push(expr()); while (take(',')); need(')'); }
        if (args.length < fn.n[0] || args.length > fn.n[1]) throw new Error(`${tk} takes ${fn.n[0]} to ${fn.n[1]} values`);
        const f = fn.f, [a, b, c] = args;
        if (args.length === 1) return node((v) => f(a!(v)));
        if (args.length === 2) return node((v) => f(a!(v), b!(v)));
        if (args.length === 3) return node((v) => f(a!(v), b!(v), c!(v)));
        return node((v) => f(...args.map((x) => x(v))));
      }
      const k = (VARS as readonly string[]).indexOf(tk);
      if (k >= 0) return node((v) => v[k]!);
      if (Object.prototype.hasOwnProperty.call(CONST, tk)) { const c = CONST[tk]!; return node(() => c); }
      throw new Error(`unknown name ${tk}`);
    }
    throw new Error(`unexpected "${tk}"`);
  };
  const f = expr();
  if (at < tokens.length) throw new Error(`unexpected "${tokens[at]}"`);
  const out: Formula = (v) => { const x = f(v); return x === x ? (x > HUGE ? HUGE : x < -HUGE ? -HUGE : x) : 0; };
  out.size = nodes;
  return out;
}
