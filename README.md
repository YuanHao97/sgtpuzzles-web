# Simon Tatham's Puzzles — web edition

A web port of [Simon Tatham's Portable Puzzle
Collection](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/): all 41
puzzles (the 40 official ones plus *Group*) compiled to WebAssembly with
[Emscripten](https://emscripten.org), running entirely in the browser.

**Play it: <https://yuanhao97.github.io/sgtpuzzles-web/>**

This port is built from
[chrisboyle/sgtpuzzles](https://github.com/chrisboyle/sgtpuzzles), the
Android port of the puzzle collection, which carries the upstream C engine
together with an Emscripten web front end that had been left unmaintained
(it no longer built). The C engine is Simon Tatham's code essentially
unmodified; the web front end (`src/emcc.c`, `src/emccpre.js`,
`src/emcclib.js`) comes from that repository, with the fixes and additions
listed under *Changes* below.

## Features

- 41 puzzles, each a standalone WebAssembly module (~130–200 KB per game)
- Full mouse and keyboard support, including the original's undo/redo,
  "solve", random seeds and permalinks
- **Touch support**, added for this port: drag puzzles work with a finger,
  and a long press acts as right-click (like the Android app)
- Save a game to a `puzzle.sav` file and load it back; preferences are kept
  in `localStorage`
- An index page with a filter box, and no server-side anything

## Repository layout

| Path | Contents |
| --- | --- |
| `index.html`, `<puzzle>.html` | the generated site (what Pages serves) |
| `js/` | generated: one `.js` + `.wasm` pair per puzzle |
| `src/` | C sources and the web front end (patched upstream snapshot) |
| `src/html/` | `jspage.pl` page generator + per-puzzle description files |
| `tools/gen-site.js` | assembles the site from the build output |
| `tools/smoketest.js` | headless-Chrome smoke test |
| `build.sh` | rebuilds everything |

## Building

Requires Emscripten (emsdk), cmake, ninja, perl and node:

    ./build.sh

which configures `build/` with

    cmake -G Ninja -B build \
        -DCMAKE_TOOLCHAIN_FILE=$EMSDK/upstream/emscripten/cmake/Platforms/Emscripten.cmake \
        -DCMAKE_BUILD_TYPE=MinSizeRel \
        -DPUZZLES_ENABLE_UNFINISHED=group \
        -DMIN_FIREFOX_VERSION=79 -DMIN_CHROME_VERSION=85 \
        src

then runs `cmake --build build` and `node tools/gen-site.js`. The smoke
test is `node tools/smoketest.js` against a local server (e.g.
`python3 -m http.server`).

## Changes relative to chrisboyle/sgtpuzzles

The web front end had drifted out of sync with the engine. Fixes:

- `puzzles.h`: move the `changed_state` / `purging_states` /
  `inertia_follow` / `allow_flash` / `android_completed` declarations and
  the `ANDROID_ARROWS_*` defines out of `#ifdef ANDROID` (midend.c and
  several games reference them on every platform).
- `emcc.c`: default implementations of `allow_flash()` and
  `android_completed()`; bring the `drawing_api` initialiser up to date
  with the current struct (`draw_thick_polygon` / `draw_thick_circle` are
  implemented with two new canvas helpers).
- `emcclib.js`: `js_canvas_stroke_poly` / `js_canvas_stroke_circle`.
- `emccpre.js`: touch handlers (tap, drag, long-press = right-click).
- `nullgame.c`, `unfinished/group.c`: sync with the current `game` struct
  (cursor-visibility slot, `game_request_keys` signature, `bool`
  `game_changed_state`).
- `cmake`: find `perl`; don't build standalone executables for the
  unfinished puzzles; Emscripten 7 minimum browser versions.
- `src/html/jspage.pl`: `--docbase` / `--backlink` options, touch CSS, and
  a header link back to the index.

## Credits and license

Puzzles and original C engine: Simon Tatham. Android port and Emscripten
front end: Chris Boyle and contributors. Web packaging, touch support and
the index page: this repository. Licensed GPL-2.0, like upstream.