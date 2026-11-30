# Rubik's Cube solver

A 48-search Kociemba two-phase solver for make.fun's "Build the best Rubik's Cube solver, 29 November 2026" bounty.

`main.ts` runs the kit's two-phase engine in every view of the cube — all 24 whole-cube
orientations, each searched directly and on the inverse (48 searches per cube) — with a fixed
node budget per search, and keeps the shortest solution. It reads `/input/<id>/cube.txt` and
writes `/output/<id>/solution.txt`.

A view is one orientation of the cube, optionally composed with the inverse: solving the inverse
cube and inverting the answer searches the same scramble from the other end. The two-phase
algorithm searches a different solution family in each view, because phase 1 must reach the
`<U, D, R2, F2, L2, B2>` subgroup and that subgroup is fixed by the axis the view puts up/down;
24 orientations give 24 different subgroups. The 24 orientations are generated at run time by
composing the three rotations below and closing them under composition, not hard-coded.

Every search is bounded by a node count (1,500,000), never by the clock, so two executions of the
program write the same bytes. On the kit's practice set it scores 707,897 of 1,000,000 against the
house baseline's 564,967.

The two-phase engine (`cube.mjs`, `twophase.mjs`) is make.fun's house baseline, derived from
cubejs 1.3.2 (MIT, Copyright (c) 2013-2017 Petri Lehtinen, Copyright (c) 2018 Ludovic Fernandez),
included unmodified from the bounty kit. The multi-view search in `main.ts` is original work for
this entry.
