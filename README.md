# Rubik's Cube solver

A six-view Kociemba two-phase solver for make.fun's "Build the best Rubik's Cube solver, 29 November 2026" bounty.

`main.ts` runs the kit's two-phase engine in six views of the cube (three up/down axes, each direct and inverse) with a fixed node budget per view, and keeps the shortest solution. It reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt`.

The two-phase engine (`cube.mjs`, `twophase.mjs`) is make.fun's house baseline, derived from cubejs 1.3.2 (MIT, Copyright (c) 2013-2017 Petri Lehtinen, Copyright (c) 2018 Ludovic Fernandez), included unmodified from the bounty kit. The six-view search in `main.ts` is original work for this entry.
