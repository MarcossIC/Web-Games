import { RING_RADIUS } from './config';
import type { ClipSpec, LevelSpec, Move, PieceColor, Point, RingSpec, RodSpec } from './types';

/**
 * The levels of Ring Out, easiest first. Each one carries a solution that
 * the tests play through the rules, so a level that cannot be cleared, or
 * whose pieces overlap, never ships.
 *
 * Linked rings sit LINK apart, so the arm between them is about 24 units
 * long; rings that overlap are threaded through each other's openings.
 */
const LINK = RING_RADIUS * 2 + 24;

function ring(x: number, y: number, color: PieceColor, facing: number, extra: Partial<RingSpec> = {}): RingSpec {
  return { x, y, color, facing, ...extra };
}

/** A closed ring: it can only hold, never be held. */
function hoop(x: number, y: number, color: PieceColor, extra: Partial<RingSpec> = {}): RingSpec {
  return { x, y, color, gap: 0, ...extra };
}

function clip(from: number, on: number, at?: number): ClipSpec {
  return at === undefined ? { from, on } : { from, on, at };
}

/** The point `distance` from (x, y) in the direction `angle` (degrees, clockwise from the right). */
function from(x: number, y: number, angle: number, distance = LINK): [number, number] {
  const a = (angle * Math.PI) / 180;
  return [Math.round((x + distance * Math.cos(a)) * 10) / 10, Math.round((y + distance * Math.sin(a)) * 10) / 10];
}

function rod(tail: [number, number], head: [number, number], color: PieceColor, extra: Partial<RodSpec> = {}): RodSpec {
  return { tail, head, color, ...extra };
}

/**
 * A bar bent into a bracket: two arms pointing the way it slides, joined
 * across by `span`, with a clamp on each arm. It can only come out the way
 * the arms point, and what lies between them comes out with it or not at
 * all. `grip` is how far along each arm its clamp sits.
 */
function bracket(
  tail: [number, number],
  angle: number,
  arm: number,
  span: number,
  color: PieceColor,
  { grip = 0.5, arm2 = arm }: { grip?: number; arm2?: number } = {}
): RodSpec {
  const head = from(...tail, angle, arm);
  const corner = from(...head, angle + 90, span);
  const end = from(...corner, angle + 180, arm2);
  return {
    tail,
    head,
    bend: [corner, end],
    clamp: [from(...tail, angle, arm * grip), from(...end, angle, arm2 * grip)],
    color,
  };
}

/**
 * A bar curved into a C: a straight stub, which the clamp holds and which
 * says the way it slides, and the arc it leads into past the head. `tip`
 * is a nub on the far end, towards the middle of the arc, which catches on
 * what the arc itself would clear.
 */
function curve(
  cx: number,
  cy: number,
  radius: number,
  start: number,
  sweep: number,
  color: PieceColor,
  { stub = 44, grip = 0.5, tip = 0 }: { stub?: number; grip?: number; tip?: number } = {}
): RodSpec {
  const head = from(cx, cy, start, radius);
  const way = start + 90 * Math.sign(sweep || 1);
  const steps = Math.max(2, Math.round(Math.abs(sweep) / 9));
  const bend: [number, number][] = [];
  for (let i = 1; i <= steps; i++) bend.push(from(cx, cy, start + (sweep * i) / steps, radius));
  if (tip) bend.push(from(cx, cy, start + sweep, radius - tip));
  return { tail: from(...head, way + 180, stub), head, bend, clamp: grip, color };
}

const L = LINK;
const [s60x, s60y] = from(0, 0, 60);
const [s120x, s120y] = from(0, 0, 120);
const [s240x, s240y] = from(0, 0, 240);

const FIRST: readonly LevelSpec[] = [
  // 1. One clip, one turn.
  {
    tip: 'Tap a ring to give it a quarter turn. Slide its tube out of the clip.',
    rings: [ring(0, 0, 'orange', 180), ring(L, 0, 'blue', 90)],
    clips: [clip(0, 1)],
    solution: [{ ring: 1, turn: 90 }],
  },
  // 2. A chain: the free end goes first.
  {
    tip: 'A ring that holds a clip cannot turn. Free the others first.',
    rings: [ring(0, 0, 'orange', 180), ring(L, 0, 'blue', 0), ring(s60x, s60y, 'purple', 90)],
    clips: [clip(0, 1), clip(2, 0)],
    solution: [
      { ring: 1, turn: 180 },
      { ring: 0, turn: -90 },
    ],
  },
  // 3. A closed ring holds three: it goes when they all have.
  {
    rings: [
      hoop(0, 0, 'yellow'),
      ring(L, 0, 'blue', 0),
      ring(s120x, s120y, 'green', 210),
      ring(s240x, s240y, 'pink', 330),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(0, 3)],
    solution: [
      { ring: 1, turn: 180 },
      { ring: 2, turn: 90 },
      { ring: 3, turn: 90 },
    ],
  },
  // 4. A rod through the opening: pull it out first.
  {
    tip: 'Tap a rod to slide it out of its clamp. It needs a clear way.',
    rings: [ring(0, 0, 'orange', 180), ring(L, 0, 'blue', 0)],
    clips: [clip(0, 1)],
    rods: [rod([L + 22, 0], [L + 170, 0], 'green')],
    solution: [{ rod: 0 }, { ring: 1, turn: 180 }],
  },
  // 5. The rod points into the opening: make way for it first, then turn back the other way.
  {
    tip: 'Drag a ring around to turn it either way.',
    rings: [ring(-L, 0, 'orange', 180), ring(0, 0, 'blue', 270, { gap: 110 })],
    clips: [clip(0, 1)],
    rods: [rod([-87, -110], [25, -45], 'green', { clamp: 0.45 })],
    solution: [{ ring: 1, turn: 30 }, { rod: 0 }, { ring: 1, turn: -85 }],
  },
  // 6. Threaded: turn the wide one to face the other and let it out.
  {
    tip: 'Rings threaded through each other get in the way. Open a way out.',
    rings: [
      ring(-L, 0, 'orange', 180),
      ring(0, 0, 'blue', 310, { gap: 136 }),
      ring(65, 0, 'pink', 130),
      ring(65 + L, 0, 'green', 0),
    ],
    clips: [clip(0, 1), clip(3, 2)],
    solution: [
      { ring: 1, turn: 50 },
      { ring: 2, turn: -100 },
      { ring: 1, turn: 135 },
    ],
  },
  // 7. A small tree: start from the leaves.
  {
    rings: [
      hoop(0, 0, 'red'),
      ring(-L, 0, 'teal', 225),
      ring(L, 0, 'yellow', 60),
      ring(-L, L, 'purple', 90),
      ring(...from(L, 0, 300), 'blue', 300),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(1, 3), clip(4, 2)],
    solution: [
      { ring: 3, turn: 180 },
      { ring: 1, turn: 105 },
      { ring: 2, turn: 210 },
    ],
  },
  // 8. Rods in each other's way.
  {
    rings: [hoop(0, 0, 'orange'), ring(L, 0, 'blue', 270), ring(0, -L, 'pink', 210)],
    clips: [clip(0, 1), clip(0, 2, 90)],
    rods: [
      rod([L, -15], [L, -118], 'green', { clamp: 0.45 }),
      rod([L + 110, -150], [75, -150], 'yellow', { clamp: 0.35 }),
    ],
    solution: [{ ring: 2, turn: -90 }, { rod: 1 }, { rod: 0 }, { ring: 1, turn: -60 }],
  },
  // 9. A bent rod: make room for the bend first.
  {
    rings: [ring(-L, 0, 'green', 270), hoop(0, 0, 'red'), ring(L, 0, 'blue', 270)],
    clips: [clip(1, 0), clip(1, 2)],
    rods: [rod([0, -90], [L, -90], 'purple', { bend: [L, -35] })],
    solution: [{ ring: 2, turn: 35 }, { rod: 0 }, { ring: 2, turn: -95 }, { ring: 0, turn: 90 }],
  },
  // 10. A chain of three threaded rings: open the end one, then the middle.
  {
    rings: [
      ring(-L, 0, 'orange', 180),
      ring(0, 0, 'blue', 310, { gap: 136 }),
      ring(65, 0, 'purple', 130),
      ring(130, 0, 'green', 180, { gap: 140 }),
      ring(130 + L, 0, 'red', 0),
      ring(65, -L, 'yellow', 270),
    ],
    clips: [clip(0, 1), clip(5, 2), clip(4, 3)],
    solution: [
      { ring: 1, turn: 50 },
      { ring: 2, turn: 110 },
      { ring: 1, turn: 135 },
      { ring: 3, turn: 130 },
    ],
  },
  // 11. Three around a closed ring, and two rods that each hold back two of them.
  {
    rings: [
      hoop(0, 0, 'orange'),
      ring(L, 0, 'blue', 255),
      ring(s120x, s120y, 'pink', 75),
      ring(s240x, s240y, 'green', 345),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(0, 3)],
    rods: [
      rod([-31, -141], [56, -31], 'purple', { clamp: 0.33 }),
      rod([-118, 196], [-24, 143], 'yellow', { clamp: 0.67 }),
    ],
    solution: [
      { ring: 1, turn: -45 },
      { rod: 0 },
      { ring: 3, turn: 45 },
      { ring: 2, turn: -15 },
      { rod: 1 },
      { ring: 2, turn: -89 },
    ],
  },
  // 12. Four around a closed ring, and three rods between them.
  {
    tip: 'Sometimes a ring only turns partway: just enough to let something else out.',
    rings: [
      hoop(0, 0, 'teal'),
      ring(L, 0, 'pink', 105),
      ring(-L, 0, 'yellow', 225),
      ring(0, L, 'purple', 180),
      ring(0, -L, 'green', 210),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(0, 3), clip(0, 4)],
    rods: [
      rod([-27, -207], [-78, -102], 'blue', { clamp: 0.42 }),
      rod([-322, -4], [-182, -8], 'orange', { clamp: 0.48 }),
      rod([220, 6], [68, 132], 'red', { clamp: 0.47 }),
    ],
    solution: [
      { ring: 3, turn: 60 },
      { rod: 2 },
      { ring: 1, turn: 45 },
      { ring: 2, turn: -30 },
      { rod: 1 },
      { ring: 2, turn: 135 },
      { rod: 0 },
      { ring: 4, turn: -90 },
    ],
  },
  // 13. Dominoes: each rod waits for the next one.
  {
    rings: [hoop(0, 0, 'purple'), ring(-L, 0, 'green', 90), ring(L, 0, 'blue', 90)],
    clips: [clip(0, 1), clip(0, 2)],
    rods: [
      rod([-L, -20], [-L, 100], 'yellow', { clamp: 0.6 }),
      rod([-200, 140], [40, 140], 'pink'),
      rod([80, 230], [80, 60], 'orange'),
    ],
    solution: [{ ring: 2, turn: 60 }, { rod: 2 }, { rod: 1 }, { rod: 0 }, { ring: 1, turn: -60 }],
  },
];

/** The corners a bar leads through past its head, however they were written. */
function bends(bend: NonNullable<RodSpec['bend']>): readonly Point[] {
  return typeof bend[0] === 'number' ? [bend as Point] : (bend as readonly Point[]);
}

/** Where a level is put inside a bigger one: turned, mirrored and moved. */
export interface Placement {
  readonly x?: number;
  readonly y?: number;
  /** Degrees, clockwise. */
  readonly turn?: number;
  /** Mirrored left to right, before it is turned. */
  readonly mirror?: boolean;
  /** New colors for its pieces, by old color. */
  readonly colors?: Partial<Record<PieceColor, PieceColor>>;
}

/** A level turned, mirrored and moved: the same puzzle, looking different. */
export function place(level: LevelSpec, where: Placement): LevelSpec {
  const turn = where.turn ?? 0;
  const a = (turn * Math.PI) / 180;
  const point = (x: number, y: number): [number, number] => {
    const mx = where.mirror ? -x : x;
    const rx = mx * Math.cos(a) - y * Math.sin(a);
    const ry = mx * Math.sin(a) + y * Math.cos(a);
    return [Math.round((rx + (where.x ?? 0)) * 10) / 10, Math.round((ry + (where.y ?? 0)) * 10) / 10];
  };
  const angle = (deg: number) => (where.mirror ? 180 - deg : deg) + turn;
  const color = (c: PieceColor) => where.colors?.[c] ?? c;
  return {
    rings: level.rings.map((r) => {
      const [x, y] = point(r.x, r.y);
      return { ...r, x, y, facing: angle(r.facing ?? 0), color: color(r.color) };
    }),
    clips: level.clips.map((c) => (c.at === undefined ? c : { ...c, at: angle(c.at) })),
    rods: (level.rods ?? []).map((r) => ({
      ...r,
      tail: point(...r.tail),
      head: point(...r.head),
      ...(r.bend ? { bend: bends(r.bend).map((p) => point(...p)) } : {}),
      ...(typeof r.clamp === 'object' ? { clamp: r.clamp.map((p) => point(...p)) } : {}),
      color: color(r.color),
    })),
    solution: level.solution.map((m) => ('rod' in m ? m : { ring: m.ring, turn: where.mirror ? -m.turn : m.turn })),
  };
}

/** Several puzzles on one board, solved one after the other. */
function combine(...levels: LevelSpec[]): LevelSpec {
  const rings: RingSpec[] = [];
  const clips: ClipSpec[] = [];
  const rods: RodSpec[] = [];
  const solution: Move[] = [];
  for (const level of levels) {
    const ringBase = rings.length;
    const rodBase = rods.length;
    rings.push(...level.rings);
    clips.push(...level.clips.map((c) => ({ ...c, from: c.from + ringBase, on: c.on + ringBase })));
    rods.push(...(level.rods ?? []));
    solution.push(
      ...level.solution.map((m) => ('rod' in m ? { rod: m.rod + rodBase } : { ring: m.ring + ringBase, turn: m.turn }))
    );
  }
  return { rings, clips, rods, solution };
}

/**
 * A second set, where the shapes grow: rings of sizes the first set never
 * used, trees that hang two deep, wheels, flowers and chains that wind.
 * They come after the first sixteen, so a player meets them having learned
 * every rule.
 */
const NEXT: readonly LevelSpec[] = [
  // 17. Rings of every size: the two small ones threaded through the big one
  //     hold it still until their own neighbours let them go.
  {
    rings: [
      ring(0, 0, 'blue', 60, { r: 95, gap: 110 }),
      ring(95, 0, 'orange', 258, { r: 38 }),
      ring(207, 0, 'green', 0),
      ring(-47.5, 82.3, 'pink', 222, { r: 38 }),
      ring(-103.5, 179.3, 'yellow', 24),
      ring(-169, 0, 'purple', 82),
      ring(84.5, -146.4, 'teal', 0),
    ],
    clips: [clip(5, 0), clip(6, 0), clip(1, 2), clip(3, 4)],
    rods: [
      rod([-150.5, 28.5], [-103.6, 100.6], 'orange', { clamp: 0.35 }),
      rod([2.9, 75.1], [63.6, 40.1], 'purple', { clamp: 0.35 }),
      rod([-79.5, 178.9], [16.5, 177.2], 'green', { clamp: 0.35 }),
    ],
    solution: [
      { rod: 2 },
      { ring: 4, turn: -90 },
      { rod: 0 },
      { ring: 0, turn: -45 },
      { ring: 0, turn: -30 },
      { ring: 2, turn: 180 },
      { rod: 1 },
      { ring: 0, turn: -180 },
    ],
  },
  // 18. A tree hanging from one ring, with a bar lying through the openings
  //     of all three leaves at once.
  {
    rings: [
      ring(0, 0, 'red', 22),
      ring(-62, -107, 'orange', 144),
      ring(62, -107, 'purple', 22),
      ring(-124, -214, 'blue', 270),
      ring(0, -214, 'green', 270),
      ring(124, -214, 'teal', 270),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(1, 3), clip(1, 4), clip(2, 4), clip(2, 5)],
    rods: [
      rod([140, -262], [-140, -262], 'red', { clamp: 0.28 }),
      rod([-206, -300], [-206, -190], 'purple'),
    ],
    solution: [
      { rod: 1 },
      { rod: 0 },
      { ring: 3, turn: 180 },
      { ring: 4, turn: -180 },
      { ring: 1, turn: -90 },
      { ring: 5, turn: -180 },
      { ring: 2, turn: 90 },
    ],
  },
  // 19. A big wheel. It cannot turn while it holds two rings; free those and
  //     it dials round, letting the rings that hold it go one by one.
  {
    rings: [
      ring(0, 0, 'blue', 0, { r: 100, gap: 90 }),
      ring(79, 136.8, 'orange', 138, { r: 34, gap: 120 }),
      ring(-79, 136.8, 'green', 42, { r: 34, gap: 120 }),
      ring(-79, -136.8, 'purple', 148, { r: 34, gap: 120 }),
      ring(79, -136.8, 'red', 300, { r: 34, gap: 120 }),
      ring(-133, -230.3, 'yellow', 240),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(3, 0), clip(4, 0), clip(5, 3)],
    rods: [
      rod([100, -88], [100, 82], 'purple'),
      rod([-61.4, 140.5], [61.9, 166.7], 'red', { clamp: 0.35 }),
      rod([50, 35], [50, -35], 'green', { clamp: 0.65 }),
      rod([-74.6, 143.5], [-22.4, 224], 'teal', { clamp: 0.35 }),
    ],
    solution: [
      { ring: 1, turn: -30 },
      { rod: 1 },
      { rod: 3 },
      { ring: 2, turn: -90 },
      { ring: 1, turn: 180 },
      { rod: 0 },
      { ring: 0, turn: -90 },
      { rod: 2 },
      { ring: 3, turn: 90 },
    ],
  },
  // 20. Six rings around a closed one, each kept shut by a rod the one before
  //     it has to clear.
  {
    rings: [
      hoop(0, 0, 'red'),
      ring(124, 0, 'orange', 290),
      ring(62, 107.4, 'blue', 130),
      ring(-62, 107.4, 'green', 50),
      ring(-124, 0, 'purple', 250),
      ring(-62, -107.4, 'teal', 170),
      ring(62, -107.4, 'yellow', 10),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(0, 3), clip(0, 4), clip(0, 5), clip(0, 6)],
    rods: [
      rod([121, -33.9], [113.5, -119.5], 'purple', { clamp: 0.35 }),
      rod([31.2, 121.8], [-46.8, 158.1], 'teal', { clamp: 0.35 }),
      rod([-121, -33.9], [-113.5, -119.5], 'orange', { clamp: 0.35 }),
    ],
    solution: [
      { ring: 3, turn: 10 },
      { rod: 1 },
      { ring: 2, turn: 90 },
      { ring: 3, turn: -90 },
      { ring: 5, turn: 10 },
      { rod: 2 },
      { ring: 4, turn: 90 },
      { ring: 5, turn: -90 },
      { ring: 6, turn: -10 },
      { rod: 0 },
      { ring: 1, turn: -90 },
      { ring: 6, turn: 90 },
    ],
  },
  // 21. A chain that winds, no two rings the same size: it comes apart from
  //     the loose end back.
  {
    rings: [
      ring(0, 0, 'red', 270, { r: 50 }),
      ring(110, 0, 'orange', 330, { r: 36 }),
      ring(177.7, 96.7, 'blue', 76, { r: 58 }),
      ring(301.2, 85.9, 'green', 326, { r: 42 }),
      ring(375.8, 174.7, 'purple', 66, { r: 50 }),
      ring(484, 145.7, 'teal', 314, { r: 38 }),
      ring(572.8, 220.3, 'yellow', 310, { r: 54 }),
    ],
    clips: [clip(0, 1), clip(1, 2), clip(2, 3), clip(3, 4), clip(4, 5), clip(5, 6)],
    rods: [
      rod([582.6, 183.6], [604.9, 100.5], 'orange', { clamp: 0.35 }),
      rod([584.4, 22.5], [661.7, 43.3], 'blue'),
      rod([326.9, 81.8], [490.8, 55.9], 'red', { clamp: 0.65 }),
      rod([501.2, -6.5], [519.9, 112], 'green', { clamp: 0.3 }),
    ],
    solution: [
      { rod: 1 },
      { rod: 0 },
      { ring: 6, turn: -90 },
      { ring: 5, turn: 30 },
      { rod: 3 },
      { rod: 2 },
      { ring: 5, turn: -180 },
      { ring: 4, turn: 180 },
      { ring: 3, turn: -180 },
      { ring: 2, turn: 180 },
      { ring: 1, turn: -180 },
    ],
  },
  // 22. The flower again, with a second ring of rings hanging off it.
  {
    rings: [
      hoop(0, 0, 'red'),
      ring(124, 0, 'orange', 82),
      ring(62, 107.4, 'blue', 0),
      ring(-62, 107.4, 'green', 24),
      ring(-124, 0, 'purple', 84),
      ring(-62, -107.4, 'teal', 144),
      ring(62, -107.4, 'yellow', 0),
      ring(248, 0, 'purple', 0),
      ring(-124, 214.8, 'yellow', 120),
      ring(-124, -214.8, 'blue', 240),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(0, 3), clip(0, 4), clip(0, 5), clip(0, 6), clip(1, 7), clip(3, 8), clip(5, 9)],
    rods: [
      rod([92.8, 93], [170.8, 56.7], 'teal', { clamp: 0.65 }),
      rod([-127.8, 33.8], [-137.6, 119.2], 'orange', { clamp: 0.35 }),
      rod([92.8, -93], [170.8, -56.7], 'green', { clamp: 0.35 }),
      rod([-151.9, -234.3], [-222.3, -283.6], 'purple', { clamp: 0.35 }),
    ],
    solution: [
      { rod: 3 },
      { ring: 8, turn: 180 },
      { rod: 1 },
      { ring: 4, turn: -90 },
      { ring: 3, turn: -90 },
      { ring: 9, turn: -180 },
      { ring: 5, turn: -90 },
      { ring: 7, turn: 180 },
      { rod: 0 },
      { rod: 2 },
      { ring: 1, turn: 90 },
      { ring: 2, turn: -90 },
      { ring: 6, turn: 90 },
    ],
  },
];

const next = (n: number) => NEXT[n - 17];

/**
 * Bars that are more than a straight stick: a bracket, held by a clamp on
 * each of its two arms, and a bar curved into a C with a nub on the end.
 * Both reach across far more of the board than a stick can, and the nub
 * holds a ring still without being joined to it at all.
 */
const BARS: readonly LevelSpec[] = [
  // 24. A bar bent into a bracket, held by a clamp on each arm: both arms
  //     lie through a whole row of openings, so nothing turns until it is out.
  {
    rings: [
      ring(0, 0, 'blue', 90),
      ring(124, 0, 'orange', 90),
      ring(248, 0, 'green', 90),
      ring(62, -107, 'red', 270),
      ring(186, -107, 'purple', 270),
    ],
    clips: [clip(3, 0), clip(3, 1), clip(4, 1), clip(4, 2)],
    rods: [
      bracket([-66, 47], 0, 390, -201, 'teal', { grip: 0.18 }),
      rod([398, 112], [398, -14], 'yellow'),
      rod([358, -84], [438, -84], 'lime', { clamp: 0.3 }),
    ],
    solution: [
      { rod: 2 },
      { rod: 1 },
      { rod: 0 },
      { ring: 0, turn: -180 },
      { ring: 1, turn: 180 },
      { ring: 2, turn: 180 },
    ],
  },
  // 25. A bar curved into a C around four rings, with a nub on its far end
  //     that reaches into the opening of one it never touches.
  {
    rings: [
      ring(0, 0, 'blue', 172),
      ring(124, 0, 'orange', 0),
      ring(0, 124, 'green', 84),
      ring(124, 124, 'purple', 0),
    ],
    clips: [clip(0, 1), clip(0, 2), clip(3, 1), clip(3, 2)],
    rods: [
      curve(62, 62, 160, 270, -150, 'teal', { tip: 40, stub: 46, grip: 0.45 }),
      rod([154.8, -14.4], [232.8, -50.7], 'navy', { clamp: 0.35 }),
    ],
    solution: [
      { rod: 1 },
      { ring: 1, turn: 90 },
      { ring: 1, turn: 90 },
      { ring: 2, turn: 30 },
      { rod: 0 },
      { ring: 2, turn: -90 },
      { ring: 2, turn: -90 },
    ],
  },
];


const at = (n: number) => FIRST[n - 1];

export const LEVELS: readonly LevelSpec[] = [
  ...FIRST,
  // 14. Two puzzles you have met, turned around.
  combine(
    place(at(6), { turn: 90, x: -40, y: 0, colors: { orange: 'teal', green: 'yellow' } }),
    place(at(5), { mirror: true, x: 150, y: 40, colors: { blue: 'red', green: 'purple' } })
  ),
  // 15. A threaded chain standing up, and rods in each other's way.
  combine(
    place(at(10), { turn: -90, x: -60, y: 0 }),
    place(at(8), { mirror: true, x: 260, y: 60, colors: { orange: 'lime', pink: 'navy' } })
  ),
  // 16. Everything at once.
  combine(
    place(at(13), { x: 0, y: 0, colors: { purple: 'navy' } }),
    place(at(9), { turn: 180, x: 0, y: -230, colors: { red: 'orange', green: 'lime', purple: 'teal' } }),
    place(at(12), { x: 430, y: 20, turn: 90, colors: { teal: 'red', pink: 'purple' } })
  ),
  ...NEXT,
  // 23. The tree and the wheel on one board.
  combine(
    next(18),
    place(next(19), { x: 429, y: -97, colors: { blue: 'navy', orange: 'pink', green: 'lime', yellow: 'blue' } })
  ),
  ...BARS,
  // 26. The bracket and the C on one board.
  combine(
    BARS[0],
    place(BARS[1], { x: 608, y: -72, colors: { blue: 'navy', teal: 'pink', orange: 'yellow' } })
  ),
];
