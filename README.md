# Simon Tatham's Puzzles — web edition

A web port of [Simon Tatham's Portable Puzzle
Collection](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/): all 41
puzzles (the 40 official ones plus *Group*) compiled to WebAssembly with
[Emscripten](https://emscripten.org), running entirely in the browser.

**Play it: <https://yuanhao97.github.io/sgtpuzzles-web/>**

**中文界面：** 右上角的语言按钮（中文 / English）可随时切换界面语言；
选择保存在浏览器本地（localStorage），中文用户的浏览器语言会被自动识别。
引擎里的全部字符串（菜单、配置项、错误提示、状态栏）和每个谜题的
说明文字都已翻译。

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
- **English / 中文 interface**, switchable at any time from the button in
  the top-right corner; the choice is remembered, and Chinese is the
  default for Chinese-language browsers

## Repository layout

| Path | Contents |
| --- | --- |
| `index.html`, `<puzzle>.html` | the generated site (what Pages serves) |
| `js/` | generated: one `.js` + `.wasm` pair per puzzle |
| `src/` | C sources and the web front end (patched upstream snapshot) |
| `src/html/` | `jspage.pl` page generator + per-puzzle description files |
| `src/html/i18n.json`, `i18n-boot.js` | front-end strings + language boot |
| `src/html/zh-instructions.txt` | Chinese game instructions |
| `src/po/zh.tsv` | engine string translations (msgid → 中文) |
| `tools/po2c.js` | turns `zh.tsv` into `src/i18n_zh.c` |
| `tools/gen-site.js` | assembles the site from the build output |
| `tools/smoketest.js` | headless-Chrome smoke test |
| `build.sh` | rebuilds everything |

## Building

Requires Emscripten (emsdk), cmake, ninja, perl and node:

    ./build.sh

which configures `build/` with

    emcmake cmake -G Ninja -B build \
        -DCMAKE_BUILD_TYPE=MinSizeRel \
        -DPUZZLES_ENABLE_UNFINISHED=group \
        -DMIN_FIREFOX_VERSION=79 -DMIN_CHROME_VERSION=85 \
        src

then runs `cmake --build build` and `node tools/gen-site.js`. The smoke
test is `node tools/smoketest.js` against a local server (e.g.
`python3 -m http.server`).

## Translations (i18n)

Two layers, because the engine strings and the page chrome live in
different worlds:

- **Engine strings** (`src/po/zh.tsv`, 402 msgids) are compiled into
  `src/i18n_zh.c` by `node tools/po2c.js` (checked in; re-run it after
  editing the .tsv). `puzzles.h` maps `_()` to `i18n_gettext()` on
  non-Android platforms, which binary-searches that table when the
  language is Chinese. `i18n_set_lang()` in `emcc.c` also forces a
  redraw, so the status bar follows the switch immediately.
- **Page chrome** is emitted as `data-lang="en"` / `data-lang="zh"`
  spans by `jspage.pl` and `gen-site.js`, and shown/hidden with CSS;
  `js/i18n-data.js` (from `src/html/i18n.json`) carries the strings
  that are built at runtime (dialogs, page titles), and
  `js/i18n-boot.js` applies the stored language before first paint.

To add another language: add a column to `zh.tsv`-style translations,
extend `i18n.json`, and teach `i18n-boot.js` about the new code.

## 中文说明

- 41 个谜题，全部用 Emscripten 编译成 WebAssembly，在浏览器里离线运行。
- 支持鼠标、键盘和**触控**（拖动解题；长按相当于右键，和安卓版一致）。
- 可存档（下载 `puzzle.sav`）和读档；偏好设置保存在 `localStorage`。
- 首页有筛选框；**右上角按钮**可随时在 English / 中文 之间切换，
  选择会被记住，中文浏览器默认显示中文。
- 重新构建：装好 emsdk、cmake、ninja、perl、node 后运行 `./build.sh`。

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
- **i18n**: `puzzles.h` `_()` now maps to `i18n_gettext()` on
  non-Android platforms (`src/i18n.c` + generated `src/i18n_zh.c`);
  `emcc.c` gains `i18n_set_lang()` / `i18n_get_lang()`; bilingual
  page chrome, instructions and index.

## Credits and license

Puzzles and original C engine: Simon Tatham. Android port and Emscripten
front end: Chris Boyle and contributors. Web packaging, touch support and
the index page: this repository. Licensed GPL-2.0, like upstream.
