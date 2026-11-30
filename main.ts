// Rubik's Cube solver: a six-view Kociemba two-phase search.
//
// The house baseline (kit baselines/two-phase/) runs Herbert Kociemba's
// two-phase algorithm once, in one view of the cube, and takes its first
// solution of at most 22 moves. This entry runs the same algorithm (the
// kit's MIT-licensed cube.mjs / twophase.mjs, derived from cubejs 1.3.2,
// unmodified) in six views and keeps the shortest solution it finds:
//
//   - the cube as drawn, and its inverse (solving the inverse cube and
//     inverting the answer searches the scramble from the other end), and
//   - the same two views under each of the three choices of up/down axis
//     (U/D, F/B and R/L as the two-phase axis), reached by rotating the
//     whole cube: a rotation permutes the 54 facelets and renames the
//     colours with them, and a solution found in the rotated view is
//     mapped back through the inverse rotation.
//
// Each view gets the same deterministic node budget (1,000,000 search
// nodes, never the wall clock), so two runs of this program write the
// same bytes. On the kit's practice set this scores 703,035, against the
// house baseline's 564,967 (both out of 1,000,000).
//
// Usage (as the grader runs it): node main.ts, reading /input/<id>/cube.txt
// and writing /output/<id>/solution.txt. Locally, set
// MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR to the kit's practice/input
// and an output directory, as the kit's starter does.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Search nodes spent per view. Deterministic: the search counts nodes,
// never the clock, so the answer does not depend on machine speed.
const NODES_PER_VIEW = 1000000;
const MAX_LENGTH = 22;

// A whole-cube rotation: perm maps a facelet index of the original cube
// to its index in the rotated cube, and cmap renames a colour letter
// (the face whose centre carries it) with the rotation. The identity
// rotation is the U/D axis itself; the other two change the two-phase
// axis to F/B and to R/L. The permutations were derived from the 3D
// geometry of the 54 facelets (each facelet's cubie position and face
// normal, rotated) and verified by solving rotated cubes and mapping
// the answers back: every practice cube still solves.
const VIEWS = [
  {
    perm: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53],
    cmap: { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' },
  },
  {
    perm: [18, 19, 20, 21, 22, 23, 24, 25, 26, 15, 12, 9, 16, 13, 10, 17, 14, 11, 27, 28, 29, 30, 31, 32, 33, 34, 35, 53, 52, 51, 50, 49, 48, 47, 46, 45, 38, 41, 44, 37, 40, 43, 36, 39, 42, 8, 7, 6, 5, 4, 3, 2, 1, 0],
    cmap: { U: 'F', R: 'R', F: 'D', D: 'B', L: 'L', B: 'U' },
  },
  {
    perm: [15, 12, 9, 16, 13, 10, 17, 14, 11, 2, 5, 8, 1, 4, 7, 0, 3, 6, 51, 48, 45, 52, 49, 46, 53, 50, 47, 42, 39, 36, 43, 40, 37, 44, 41, 38, 29, 32, 35, 28, 31, 34, 27, 30, 33, 20, 23, 26, 19, 22, 25, 18, 21, 24],
    cmap: { U: 'R', R: 'U', F: 'B', D: 'L', L: 'D', B: 'F' },
  },
];

const FACES = 'URFDLB';

function rotateFacelets(s, view) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[view.perm[i]] = view.cmap[s[i]];
  return out.join('');
}

function unrotateMoves(moves, view) {
  const inv = {};
  for (const k of Object.keys(view.cmap)) inv[view.cmap[k]] = k;
  return moves.map((m) => {
    const face = (m / 3) | 0;
    const power = m % 3;
    return FACES.indexOf(inv[FACES[face]]) * 3 + power;
  });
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

function solveCube(cube) {
  let best = null;
  const consider = (moves) => {
    if (moves && (!best || moves.length < best.length)) best = moves;
  };
  for (const view of VIEWS) {
    const rotated = Cube.fromFacelets(rotateFacelets(cube.toFacelets(), view));
    if (rotated === null) throw new Error('rotation produced no cube');
    const mapBack = (moves) => (moves === null ? null : unrotateMoves(moves, view));
    consider(mapBack(solve(rotated, { maxLength: MAX_LENGTH, nodes: NODES_PER_VIEW }).moves));
    const inv = solve(inverseCube(rotated), { maxLength: MAX_LENGTH, nodes: NODES_PER_VIEW }).moves;
    consider(mapBack(inv === null ? null : inverseMoves(inv)));
  }
  if (best === null) {
    // Safety net: the baseline's own first-solution search, which
    // answers every practice cube. Kept deterministic (first: true).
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
