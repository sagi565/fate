// ============================================================================
// How the AI is asked to invent attacks. It gets a small language (shared/spell.ts):
// it draws the things itself and moves them with formulas. There is no list of
// moves to choose from, only the language and what makes an attack good.
// ============================================================================
import { SKILL_POSES } from '@fate/shared';
import { PATH_ELEMENTS, PATH_STATS, PATH_STATUSES } from '@fate/skill-forge';

/** One finished move of a name nobody plays, to show how much care a move takes. */
const EXAMPLE = String.raw`{"name":"The Big One","see":"The float bobs, the line goes tight, and a barn-sized pike bursts from a puddle under the foe, jaws shut, and flops back with a splash.","line":"It was THIS big.","element":"water","color":"#2f7fb8","glow":"#bfe9ff","art":[{"id":"open","looks":"side view of a pike with its jaws wide open: long green body, forked tail left, big triangular mouth full of white teeth right, yellow eye","layers":["M-50 0 Q-20 -30 14 -24 L48 -34 L22 0 L48 26 L14 26 Q-20 30 -50 0 Z|#5fae6a>#e8f0c0","poly -40,0 -50,-26 -28,-10|#3f8a52","poly -40,2 -50,28 -28,12|#3f8a52","poly 18,-20 24,-8 30,-24 35,-12 42,-30|#ffffff","poly 18,22 24,8 30,22 36,10 42,24|#ffffff","circle 8 -14 6|#ffe45a|#1c2a1c 3","M-20 -8 Q-10 0 -20 10 M-8 -8 Q2 0 -8 10||#3f8a52 3"]},{"id":"shut","looks":"the same pike with its mouth closed","layers":["M-50 0 Q-20 -30 14 -20 L50 -4 L50 4 L14 22 Q-20 30 -50 0 Z|#5fae6a>#e8f0c0","poly -40,0 -50,-26 -28,-10|#3f8a52","poly -40,2 -50,28 -28,12|#3f8a52","line 12,0 50,0|| #1c2a1c 3","circle 8 -12 6|#ffe45a|#1c2a1c 3"]},{"id":"puddle","looks":"a flat blue puddle seen from the side, lighter in the middle","layers":["ellipse 0 0 50 40 0|#bfe9ff>#2f7fb8","ellipse 0 0 30 20 0||#ffffff 4"]},{"id":"drop","looks":"one fat water drop","layers":["M0 -50 Q34 6 26 24 Q0 60 -26 24 Q-34 6 0 -50 Z|#e8fbff>#3f9ad0"]},{"id":"float","looks":"a red and white fishing float with a black tip","layers":["ellipse 0 8 24 30 0|#ffffff","M-24 8 Q-24 -24 0 -24 Q24 -24 24 8 Z|#e8392f","rect -3 -50 6 28|#333333"]}],"pieces":[{"id":"puddle","does":"opens under the foe and closes at the end","art":"puddle","n":1,"at":"0","life":"1.5","x":"tx","y":"2","w":"110*back(u*5)*(1-smooth(0.85,1,u))","h":"18","rot":"0","alpha":"1","behind":true},{"id":"float","does":"bobs nervously on it, the warning","art":"float","n":1,"at":"0","life":"0.3","x":"tx","y":"10+5*sin(t*40)","w":"14","h":"20","rot":"12*sin(t*30)","alpha":"1"},{"id":"pike","does":"leaps out in an arc, bites the foe on the way up and falls back","art":"shut,open","n":1,"at":"0.28","life":"0.95","x":"tx-30+80*u","y":"-60+190*sin(pi*u)","w":"150","h":"76","rot":"path","alpha":"1","hits":true,"again":0.3,"trail":0.2,"shake":0.5,"sparks":{"color":"#bfe9ff","rate":40,"size":4,"speed":80,"life":0.5,"rise":-200}},{"id":"splash","does":"five drops fly when it breaks out and five when it falls in","art":"drop","n":10,"at":"0.28+floor(i/5)*0.75","life":"0.6","x":"tx+floor(i/5)*50+(i%5-2)*(30+160*t)*(0.5+r)","y":"(200+120*q)*t-460*t*t","w":"9+8*r","h":"13+8*r","rot":"path","alpha":"1-in(u)"}],"body":{"pose":"channel","go":"-14","goTime":0.25,"rot":"10*sin(pi*u)"},"sound":[{"at":0,"from":900,"to":1300,"len":0.08,"noise":0,"vol":0.4,"wave":"sine"},{"at":0.28,"from":600,"to":120,"len":0.5,"noise":0.8,"vol":0.9,"wave":"sine"},{"at":0.7,"from":180,"to":60,"len":0.12,"noise":0.3,"vol":0.8,"wave":"triangle"},{"at":1.05,"from":900,"to":200,"len":0.4,"noise":0.9,"vol":0.6,"wave":"sine"}],"status":"knockup","push":60}`;

const LANGUAGE = `THE LANGUAGE
An attack is things you DRAW ("art") and PIECES of them that move by formulas you write.

SPACE: 2D side view. x = pixels FORWARD from the hero, y = pixels UP from the ground, 0,0 is between the hero's feet. The hero is 44 tall and 24 wide (hand at x 14, y 22; head at y 38). Foes stand on the ground, about 40 tall, usually 40 to 250 ahead. The screen shows about 300 in each direction. tx,ty = middle of the foe in front (ty is about 20), updated while they move.
TIME: seconds.

ART: up to 6 drawings: {"id":"ball","looks":"what one sees: view, silhouette, parts, colours","layers":[...]}. Write "looks" first, then draw exactly that. Each drawing fills a box from -50 to 50 (x right = forward, y DOWN as in SVG) and is drawn FACING RIGHT, large, touching the edges of the box: its size in the world comes from w and h. A layer is "shape|fill|stroke":
 shape: "circle cx cy r", "ellipse cx cy rx ry angle", "rect x y w h", "poly x,y x,y x,y ...", "line x,y x,y ...", "text 0 0 90 7" (middle, size, then ONE or two letters, digits or signs like ! ? % # and hearts or notes: only when the name is about them), or an SVG path "M-50 0 Q0 -40 50 0 ... Z".
 fill: "#rrggbb", or "#rrggbb>#rrggbb" (circles: from the middle out; others: top to bottom), or empty. stroke: "#rrggbb 6" (colour and width) or empty.
 Example of a layer: "M-46 10 Q-10 -44 46 -4 Q4 -12 -46 10 Z|#fff4c0>#ff9a2a|#8a3a10 3".
 Draw what the thing IS, so that anybody recognises it at a glance from its outline. The first layer is the whole silhouette as one path with 8 to 20 points: corners where the thing has corners, notches, horns, ears, fingers, teeth. Then 3 to 7 more layers, big shape first, then parts, then details and a light spot. A blade has an edge, a guard and a grip; a cat's paw has pads and claws; a guitar has a body, a neck and strings. Never leave it at a plain circle unless it really is a ball. A contour and shading are added for you.

PIECES: up to 7: {"id","does" (its part in the story),"art","n","at","life","x","y","w","h","rot","alpha",...}. Every value of at, life, x, y, w, h, rot, alpha is a FORMULA (a string) of:
 t seconds since this copy appeared, u = 0..1 through its life, i = number of the copy (0..n-1), n, r and q = two random numbers 0..1 fixed for each copy, tx ty the foe, cx cy the hero's feet now, px py where its parent ended (see after), pi. "at", "life" are worked out once per copy from i, n, r, q.
 Operators + - * / % ^ ( ), comparisons, a ? b : c, and sin cos tan atan2 abs min max sqrt floor round sign exp pow clamp(v,lo,hi) mix(a,b,k) smooth(a,b,v) step(edge,v) out(u) in(u) inout(u) back(u) bounce(u) elastic(u) noise(v) tri(v) mod(a,b). Angles inside sin/cos are radians.
 art: id of a drawing; "a,b" flips between two drawings (wings, jaws); "hero" = a living copy of the hero (w,h 44).
 pivot: "" = x,y is the middle of the drawing; "left" = x,y is its LEFT END and it turns and grows from there (a blade from its grip in the hand, an arm, a tongue, a beam from the mouth); "bottom" = x,y is its FOOT (a tree, a wall, a pillar growing up, something that topples).
 n copies, at = when each appears, life in seconds, w and h in pixels, rot in degrees counter-clockwise or "path" (points where it flies), alpha 0..1.
 hits:true strikes every foe the picture touches; again:0.15 = may strike the same foe again after 0.15 s (0 = once); stop:true = ends on the first foe it touches.
 after:"otherId" = born where each copy of that earlier piece ends (use px,py). after:"hit" = born where a foe is struck (use px,py; it is only a picture).
 glow 0..1 = shines from within (light, energy, fire). trail 0..1 = leaves fading copies. sparks: {"color","rate" per second,"size","speed","life","rise"} = small bits coming off it (rise below 0 falls). shake 0..1 = the ground thumps when it appears. behind:true = drawn behind the hero.
 How things are said, only as grammar: thrown "20+460*t"; seeking "mix(16,tx,in(u))"; lobbed y "20+260*t-420*t*t"; dropped from the sky y "mix(260,10,in(u))"; a blade swung from the hand: pivot "left", x "cx+10", y "cy+22", rot "mix(140,-50,out(u*2))"; circling the hero: x "cx+cos(9*t+i*2.1)*46", y "22+sin(9*t+i*2.1)*20"; growing from the ground: pivot "bottom", y "0", h "90*back(u*3)"; a beam from the hand: pivot "left", x "14", w "300*out(u*4)"; copies side by side "tx+(i-(n-1)/2)*40"; staggered at "i*0.07"; soft end alpha "1-smooth(0.7,1,u)".

BODY: what the hero's own body does: {"pose": one of ${SKILL_POSES.join(', ')}; "go": pixels carried forward (0 = stays, "tx-30" = to the foe, negative = backwards), "goTime": seconds; "lift": jump height over t, u; "rot": degrees, a full turn is "-360*u"; "alpha"}.
SOUND: 1 to 4 sounds made of tones: {"at","from" Hz,"to" Hz,"len" seconds,"noise" 0..1 (1 = pure hiss, blast, crunch),"vol" 0..1,"wave": sine, triangle, square, sawtooth}. A deep thud: from 140 to 45, noise 0.4. A coin: from 1900 to 2100, noise 0, sine. A blade: from 5000 to 1800, noise 0.9.
status: "" or one of ${PATH_STATUSES.join(', ')}, only when the attack really does that. push: how hard foes are thrown back, 0 to 400, negative (to -250) pulls them in.`;

const GOOD = `WHAT MAKES IT GOOD
- START FROM THE NAME, NOT FROM GAMES. Ask what this name IS and does that nothing else does, and make THAT the attack. A move that could belong to another name is a failure. No generic slashes, orbs, energy waves, beams, stars or rings unless the name itself is about them.
- A known character or person: play the way they REALLY fight and move: same weapon and how many, same stance, rhythm, creatures, colours and signature images, so a fan recognises it without reading. Only the wording is ours: never use a canonical attack name, title or catchphrase.
- A job: its real tools and real moments. A thing, food or animal: what its own body does, physical and funny or grand. A two-word name: both words visible in every move, fused. An ordinary first name: one clear fantasy from its real meaning or origin, and stay with it. A misspelled word: the word they meant. An invented word: decide what it sounds like and stay with it.
- Every move tells a tiny story in under 1.5 seconds: a wind-up (something appears, the body gathers), a strike that lands on tx, and an aftermath (what breaks, splashes, bounces or falls, after:"hit" or after a piece). Use 4 to 7 pieces with different jobs.
- Every move of this name must work in a different WAY: other path, other timing, other things, other use of the body. Surprise us: things may ride, roll, bite, fold, bounce, wrap, stack, pour, unroll, stampede, close like a jaw, be pulled back by a string, circle and then strike, come from behind the foe, grow out of the ground.
- Read at a glance: the hero is only 44 px tall, so the main thing is LARGE: 45 to 70 px in the basic attack, 80 to 150 px in the first move, up to 300 px at the end of the path. Its colours are bright and different from each other. Bits and splinters are 10 to 20 px.
- Things live: they swell when they appear (back(u*4)), turn, wobble, squash when they land, lean into their flight, shake before they burst. Nothing just fades in and out in one place. Fades last at most the last fifth of a life. Not everything glows: only light, fire and energy do.
- It must hit: at least one piece with hits:true whose picture really passes over the foe at tx (x reaches tx, y between 0 and 45 there). A foe can also stand near (40) or far (250), so aim with tx. A close-range move carries the body to the foe with go.
- Timing: the first blow within 0.45 s, everything over within ${2.4} s.

AN EXAMPLE OF THE CARE WE WANT, the known move of somebody called Fisherman (never reuse its things, its story or its numbers):
${EXAMPLE}`;

export const BIRTH_ARTS_BRIEF = `TASK: a new hero is born in our 2D game and only their NAME decides how they fight. Invent it: who they are, the plan of their whole path, and now their first two attacks, as programs in the language below. The player must look at them and say "of course, that is exactly me, and nobody else has this".

First "idea": who this is and how they fight, one or two sentences, concrete. Then "plan": six jobs from beginner to legend; for each a "title" (at most 26 letters, each greater than the last) and "brings": the two moves it will bring, in one sentence of concrete pictures, twelve different ideas in all, each true to the name. Jobs 5 and 6 bring the greatest thing this name could ever do.
Then "basic": the quick attack used all the time (over within 0.7 s, first blow within 0.2 s, 2 or 3 pieces, simple but unmistakably theirs) and "first": the move they are known for.
"rank" is how strong the name was born, E lowest to S highest. S and A open like legends: large, many pieces, spectacular. D and E open small, humble and a little clumsy, and still unmistakably this name.
"color" is the main colour, "glow" a much lighter one. "traits": two things always true about them, stats: one or two of ${PATH_STATS.join(', ')}.

${LANGUAGE}

${GOOD}

For each move: "name" 1 to 4 vivid words (at most 28 letters, our own invention, never canonical), "see": what happens before our eyes in at most 25 words, "line": one short sentence with character, no numbers. Write "see" first and then build exactly that.`;

export const JOB_ARTS_BRIEF = `TASK: a hero of our 2D game grows. Their NAME decides how they fight. Invent the moves of the jobs listed in "jobs": exactly two moves for each of them (job 2 brings THREE), as programs in the language below. The player must look at them and say "of course, that is exactly me, and nobody else has this".

"idea" and "plan" say who they are and what each job brings: follow the plan, make it better if you can. "has" lists the moves they already hold: every new move must look and work differently from all of them, and still belong to the same hero. "deeds" is how they really played: let it colour the new moves.
Moves grow with the job: job 2 is skilled, job 3 and 4 are big and strange, the FIRST move of jobs 5 and 6 is the ultimate: the greatest thing this name could ever do, filling the screen, up to 4 s long, long:true.
In every job at least one of the two is a plain attack without "long" and without "self". A move may have "long":true when it goes on for more than 2.5 s (at most 7 s; it then waits before it can be used again), and "self": what it does for the hero, one or two of heal, ${PATH_STATS.join(', ')} (at most one such move in every two jobs; it also waits).
"job" is the number of the job the move belongs to.

${LANGUAGE}

${GOOD.replace('everything over within 2.4 s', 'everything over within 2.4 s unless long')}

For each move: "name" 1 to 4 vivid words (at most 28 letters, our own invention, never canonical), "see": what happens before our eyes in at most 25 words, "line": one short sentence with character, no numbers. Write "see" first and then build exactly that.`;

const str = { type: 'string' }, num = { type: 'number' }, bool = { type: 'boolean' };
const obj = (properties: Record<string, unknown>, required: string[] = Object.keys(properties)): Record<string, unknown> => ({ type: 'object', additionalProperties: false, required, properties });
const list = (items: unknown): Record<string, unknown> => ({ type: 'array', items });

const MOVE_PROPS = {
  name: str, see: str, line: str, element: { type: 'string', enum: [...PATH_ELEMENTS] }, color: str, glow: str,
  art: list(obj({ id: str, looks: str, layers: { ...list(str), minItems: 2 } })),
  pieces: list(obj({
    id: str, does: str, art: str, n: num, at: str, life: str, x: str, y: str, w: str, h: str, rot: str, alpha: str, pivot: str, hits: bool, again: num, stop: bool, after: str, glow: num, trail: num, shake: num, behind: bool,
    sparks: obj({ color: str, rate: num, size: num, speed: num, life: num, rise: num }),
  }, ['id', 'does', 'art', 'n', 'at', 'life', 'x', 'y', 'w', 'h', 'rot', 'alpha'])),
  body: obj({ pose: { type: 'string', enum: [...SKILL_POSES] }, go: str, goTime: num, lift: str, rot: str, alpha: str }, ['pose']),
  sound: list(obj({ at: num, from: num, to: num, len: num, noise: num, vol: num, wave: { type: 'string', enum: ['sine', 'triangle', 'square', 'sawtooth'] } })),
  status: str, push: num, wind: num,
};
const NEED = ['name', 'see', 'line', 'element', 'color', 'glow', 'art', 'pieces', 'body', 'sound', 'status', 'push'];
/** At least so many drawings and pieces: a move made of one thing is a move nobody remembers. */
const rich = (props: Record<string, unknown>, art: number, pieces: number): Record<string, unknown> => ({ ...props, art: { ...(props.art as object), minItems: art }, pieces: { ...(props.pieces as object), minItems: pieces } });
const BASIC = obj(rich(MOVE_PROPS, 2, 2), NEED), MOVE = obj(rich(MOVE_PROPS, 3, 4), NEED);
const JOB_MOVE = obj({ job: num, ...rich(MOVE_PROPS, 3, 4), long: bool, self: list({ type: 'string', enum: ['heal', ...PATH_STATS] }) }, ['job', ...NEED]);

export const BIRTH_ARTS_SCHEMA = obj({
  idea: str, element: { type: 'string', enum: [...PATH_ELEMENTS] }, color: str, glow: str,
  plan: list(obj({ title: str, brings: str })), basic: BASIC, first: MOVE,
  traits: { ...list(obj({ name: str, stats: list({ type: 'string', enum: [...PATH_STATS] }), line: str })), minItems: 2 },
});
export const JOB_ARTS_SCHEMA = obj({ moves: list(JOB_MOVE) });
