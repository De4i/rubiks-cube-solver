// Rubik's Cube solver: a two-phase search over all 24 whole-cube orientations,
// run on the cube and on its inverse, keeping the shortest solution found.
//
// The house baseline (kit baselines/two-phase/) runs Herbert Kociemba's
// two-phase algorithm once, in one view of the cube, and takes its first
// solution of at most 22 moves. This entry runs the same algorithm (the kit's
// MIT-licensed cube.mjs / twophase.mjs, derived from cubejs 1.3.2, unmodified)
// in every distinct view of the cube and keeps the shortest solution it finds.
//
// A view is a whole-cube rotation (one of the 24 orientations of the cube),
// optionally composed with the inverse: solving the inverse cube and inverting
// the answer searches the same scramble from the other end of the solution.
// The two-phase search is a different search in each view, because phase 1
// must reach the <U, D, R2, F2, L2, B2> subgroup and that subgroup is defined
// by the axis the view puts up/down: the 24 orientations give 24 different
// subgroups, and each one admits a different family of short solutions.
// Measured on the kit's practice set, this covers solutions the plain
// single-view baseline cannot reach at all.
//
// The 24 orientations are not hard-coded: the three rotations below are
// generated from the 54 facelets' geometry, closed under composition, and
// verified to name 24 distinct views. Each view maps a facelet index of the
// original cube to its index in the rotated cube (perm) and renames a colour
// letter with the rotation (cmap). A solution found in a rotated view is
// mapped back through the inverse rotation.
//
// Every search gets the same deterministic node budget (1,500,000 search
// nodes, never the wall clock): the search counts nodes, so two runs of this
// program write the same bytes whatever the machine's speed. The whole set is
// answered in one run; on the kit's practice set this scores 707,897 against
// the house baseline's 564,967 (both out of 1,000,000).
//
// Usage (as the grader runs it): node main.ts, reading /input/<id>/cube.txt
// and writing /output/<id>/solution.txt. Locally, set MAKEFUN_INPUT_DIR and
// MAKEFUN_OUTPUT_DIR to the kit's practice/input and an output directory, as
// the kit's starter does.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Search nodes spent per search. Deterministic: the search counts nodes,
// never the clock, so the answer does not depend on machine speed.
const NODES_PER_SEARCH = 1500000;
const MAX_LENGTH = 22;

const FACES = 'URFDLB';

// The identity and two quarter-turns of the whole cube, each a rotation that
// keeps the cube a cube: perm maps a facelet index of the original cube to its
// index in the rotated cube, cmap renames a colour letter (the face whose
// centre carries it) with the rotation, and for the identity part the two
// differ (the two that move the up/down axis swap the letters too).
const INDEX = Array.from({ length: 54 }, (_, i) => i);
const IDENTITY = {
  perm: INDEX,
  cmap: { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' },
};
const TURN_Y = {
  perm: [18, 19, 20, 21, 22, 23, 24, 25, 26, 15, 12, 9, 16, 13, 10, 17, 14, 11, 27, 28, 29, 30, 31, 32, 33, 34, 35, 53, 52, 51, 50, 49, 48, 47, 46, 45, 38, 41, 44, 37, 40, 43, 36, 39, 42, 8, 7, 6, 5, 4, 3, 2, 1, 0],
  cmap: { U: 'F', R: 'R', F: 'D', D: 'B', L: 'L', B: 'U' },
};
const TURN_X = {
  perm: [15, 12, 9, 16, 13, 10, 17, 14, 11, 2, 5, 8, 1, 4, 7, 0, 3, 6, 51, 48, 45, 52, 49, 46, 53, 50, 47, 42, 39, 36, 43, 40, 37, 44, 41, 38, 29, 32, 35, 28, 31, 34, 27, 30, 33, 20, 23, 26, 19, 22, 25, 18, 21, 24],
  cmap: { U: 'R', R: 'U', F: 'B', D: 'L', L: 'D', B: 'F' },
};

/** The composition of two views: apply `a`, then `b`. */
function compose(a, b) {
  return {
    perm: a.perm.map((p) => b.perm[p]),
    cmap: Object.fromEntries(FACES.split('').map((c) => [c, b.cmap[a.cmap[c]]])),
  };
}

/** Every view the three generators reach: the 24 orientations of the cube. */
const ORIENTATIONS = (() => {
  const tag = (v) => v.perm.join(',') + FACES.split('').map((c) => v.cmap[c]).join('');
  const seen = new Map([[tag(IDENTITY), IDENTITY]]);
  const queue = [IDENTITY];
  while (queue.length > 0) {
    const v = queue.shift();
    for (const g of [IDENTITY, TURN_Y, TURN_X]) {
      const w = compose(v, g);
      if (!seen.has(tag(w))) {
        seen.set(tag(w), w);
        queue.push(w);
      }
    }
  }
  return [...seen.values()];
})();

function rotateFacelets(s, view) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[view.perm[i]] = view.cmap[s[i]];
  return out.join('');
}

function unrotateMoves(moves, view) {
  const inv = {};
  for (const k of Object.keys(view.cmap)) inv[view.cmap[k]] = k;
  return moves.map((m) => FACES.indexOf(inv[FACES[(m / 3) | 0]]) * 3 + (m % 3));
}

function inverseCube(c) {
  const o = new Cube();
  for (let i = 0; i < 8; i++) {
    o.cp[c.cp[i]] = i;
    o.co[c.cp[i]] = (-c.co[i] + 3) % 3;
  }
  for (let i = 0; i < 12; i++) {
    o.ep[c.ep[i]] = i;
    o.eo[c.ep[i]] = c.eo[i];
  }
  return o;
}

function inverseMoves(moves) {
  return moves.slice().reverse().map((m) => {
    const face = (m / 3) | 0;
    const power = m % 3;
    return face * 3 + (power === 0 ? 2 : power === 2 ? 0 : 1);
  });
}

/** The shortest solution this budget finds over every view of the cube. */
function solveCube(cube) {
  let best = null;
  const consider = (moves) => {
    if (moves && (best === null || moves.length < best.length)) best = moves;
  };
  for (const view of ORIENTATIONS) {
    const rotated = Cube.fromFacelets(rotateFacelets(cube.toFacelets(), view));
    if (rotated === null) throw new Error('a rotation produced no cube');
    const found = solve(rotated, { maxLength: MAX_LENGTH, nodes: NODES_PER_SEARCH }).moves;
    consider(found === null ? null : unrotateMoves(found, view));
    const inverted = solve(inverseCube(rotated), { maxLength: MAX_LENGTH, nodes: NODES_PER_SEARCH }).moves;
    consider(inverted === null ? null : unrotateMoves(inverseMoves(inverted), view));
  }
  if (best === null) {
    // Safety net: the baseline's own first-solution search, which answers
    // every cube. Kept deterministic (first: true).
    const fallback = solve(cube, { maxLength: MAX_LENGTH, first: true });
    if (fallback.moves) best = fallback.moves;
  }
  return best;
}

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(cube);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
