# Rubik's Cube solver

A multi-view Kociemba two-phase solver for make.fun's "Build the best Rubik's Cube solver, 29 November 2026" bounty.

`main.ts` runs the kit's two-phase engine in many views of the cube at once — every orientation of
the cube, each searched directly and on the inverse — with a fixed node budget per search, and
keeps the shortest solution. It reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt`.

A view is one orientation of the cube, optionally composed with the inverse: solving the inverse
cube and inverting the answer searches the same scramble from the other end. The two-phase
algorithm searches a different solution family in each view, because phase 1 must reach the
`<U, D, R2, F2, L2, B2>` subgroup, and that subgroup is fixed by the axis the view puts up/down.
The 24 orientations are generated at run time by closing three whole-cube quarter-turns under
composition, not hard-coded.

The budget is spent where it pays, measured on the kit's practice set with the kit's own grader:
the twelve orientations of the three up/down axes get 1,250,000 nodes each (they score 707,897 in
11 s of the competition's 60-second wall), and the other twelve get 200,000 nodes each as insurance
for a scramble whose family is awkward for the first twelve. Searching all twenty-four deeply
instead scores the same 707,897 but takes 22 s of the wall.

Every search is bounded by a node count, never by the clock, so two executions write the same bytes
whatever the machine's speed. In the server's own sandbox the entry scores 707,897 of 1,000,000 in
25% of the wall, against the house baseline's 564,967.

The two-phase engine (`cube.mjs`, `twophase.mjs`) is make.fun's house baseline, derived from
cubejs 1.3.2 (MIT, Copyright (c) 2013-2017 Petri Lehtinen, Copyright (c) 2018 Ludovic Fernandez),
included unmodified from the bounty kit. The multi-view search in `main.ts` is original work for
this entry.
