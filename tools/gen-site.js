#!/usr/bin/env node
/*
 * gen-site.js: turn the Emscripten build output into the static web
 * site that gets served by GitHub Pages.
 *
 *   1. copies each puzzle's .js and .wasm files into js/
 *   2. runs src/html/jspage.pl to generate one HTML page per puzzle
 *   3. writes the index.html launcher page, with each puzzle's
 *      display name, description and objective parsed out of the
 *      CMakeLists.txt files
 *
 * Bilingual support: src/html/i18n.json becomes js/i18n-data.js, the
 * boot script js/i18n-boot.js is copied alongside, and the Chinese
 * instruction text in src/html/zh-instructions.txt is handed to
 * jspage.pl via --zhtxt.
 *
 * Run it from anywhere; it works relative to its own location.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const buildDir = path.join(root, 'build');
const jsDir = path.join(root, 'js');
const gamesDir = path.join(root, 'src', 'html', 'games');
const jspage = path.join(root, 'src', 'html', 'jspage.pl');
const footer = path.join(root, 'src', 'html', 'footer.html');
const zhtxtFile = path.join(root, 'src', 'html', 'zh-instructions.txt');
const i18nJson = path.join(root, 'src', 'html', 'i18n.json');
const i18nBoot = path.join(root, 'src', 'html', 'i18n-boot.js');

const DOCBASE = 'https://www.chiark.greenend.org.uk/~sgtatham/puzzles/doc/';

/* ------------------------------------------------------------------ */
/* 1. The list of puzzles (official ones plus any enabled from
 *    'unfinished'), as written by the cmake build.                    */

const gamelist = fs.readFileSync(path.join(buildDir, 'gamelist.txt'), 'utf8')
    .split('\n').map(s => s.trim()).filter(Boolean);

/* ------------------------------------------------------------------ */
/* 2. Parse the puzzle(NAME DISPLAYNAME "..." DESCRIPTION "..."
 *    OBJECTIVE "...") declarations out of the CMakeLists files.      */

function parsePuzzleBlocks(file) {
    const src = fs.readFileSync(file, 'utf8');
    const puzzles = {};
    const re = /^puzzle\(/gm;
    let m;
    while ((m = re.exec(src)) !== null) {
        const nameMatch = /^puzzle\((\w+)/.exec(src.slice(m.index));
        const name = nameMatch[1];

        // Scan the block's argument text, tracking string literals
        // (including C-style backslash-newline continuations inside
        // them) until the closing parenthesis.
        let i = m.index + m[0].length;
        let args = '';
        let inStr = false, esc = false;
        for (; i < src.length; i++) {
            const c = src[i];
            if (inStr) {
                if (esc) { args += c; esc = false; continue; }
                if (c === '\\') {
                    if (src[i + 1] === '\n') { i++; continue; } // line continuation
                    esc = true;
                    continue;
                }
                if (c === '"') { inStr = false; args += '"'; continue; }
                args += c;
                continue;
            }
            if (c === '"') { inStr = true; args += '"'; continue; }
            if (c === '#') {
                while (i < src.length && src[i] !== '\n') i++;
                continue;
            }
            if (c === ')') break;
            args += c;
        }

        const fields = {};
        const fre = /(DISPLAYNAME|DESCRIPTION|OBJECTIVE)\s*"((?:[^"\\]|\\.)*)"/g;
        let fm;
        while ((fm = fre.exec(args)) !== null)
            fields[fm[1]] = fm[2].replace(/\\([\\"])/g, '$1');
        puzzles[name] = fields;
    }
    return puzzles;
}

const meta = Object.assign(
    parsePuzzleBlocks(path.join(root, 'src', 'CMakeLists.txt')),
    parsePuzzleBlocks(path.join(root, 'src', 'unfinished', 'CMakeLists.txt'))
);

for (const name of gamelist) {
    if (!meta[name] || !meta[name].DISPLAYNAME)
        throw new Error(`no metadata found for puzzle '${name}'`);
}

/* ------------------------------------------------------------------ */
/* 3. Copy the built .js/.wasm files into js/.                         */

fs.mkdirSync(jsDir, { recursive: true });
for (const name of gamelist) {
    for (const ext of ['js', 'wasm']) {
        let src = path.join(buildDir, `${name}.${ext}`);
        if (!fs.existsSync(src))
            src = path.join(buildDir, 'unfinished', `${name}.${ext}`);
        if (!fs.existsSync(src))
            throw new Error(`missing build output ${name}.${ext}`);
        fs.copyFileSync(src, path.join(jsDir, `${name}.${ext}`));
    }
}

/* ------------------------------------------------------------------ */
/* 4. Generate one HTML page per puzzle with jspage.pl.                */

const gameFiles = fs.readdirSync(gamesDir)
    .filter(f => f.endsWith('.html'))
    .sort()
    .map(f => path.join(gamesDir, f));

execFileSync('perl', [
    jspage,
    '--jspath=js/',
    '--backlink=./',
    `--docbase=${DOCBASE}`,
    `--zhtxt=${zhtxtFile}`,
    footer,
    ...gameFiles,
], { cwd: root, stdio: 'inherit' });

/* The i18n data (window.SGT_I18N) and the boot script that applies the
 * stored language before first paint. */
fs.copyFileSync(i18nBoot, path.join(jsDir, 'i18n-boot.js'));
fs.writeFileSync(path.join(jsDir, 'i18n-data.js'),
                 'window.SGT_I18N = ' +
                 fs.readFileSync(i18nJson, 'utf8') + ';\n');

/* ------------------------------------------------------------------ */
/* 5. Write the index.html launcher page.                              */

function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Which games come from the 'unfinished' directory? jspage.pl's input
// files say so on their first line.
const unfinished = new Set();
for (const f of gameFiles) {
    const first = fs.readFileSync(f, 'utf8').split('\n', 1)[0];
    const name = path.basename(f, '.html');
    if (/^unfinished:/.test(first)) unfinished.add(name);
    else if (!gamelist.includes(name)) unfinished.add(name);
}

const i18n = JSON.parse(fs.readFileSync(i18nJson, 'utf8'));
const zhGames = i18n.zh.games || {};

const cards = gamelist.map(name => {
    const d = meta[name];
    const zh = zhGames[name] || [];
    const badge = unfinished.has(name)
        ? ' <span class="badge"><span data-lang="en">unfinished</span><span data-lang="zh">未完成</span></span>'
        : '';
    const hay = esc(`${name} ${d.DISPLAYNAME} ${zh[0] || ''} ` +
                    `${d.DESCRIPTION || ''} ${zh[1] || ''} ` +
                    `${d.OBJECTIVE || ''} ${zh[2] || ''}`).toLowerCase();
    return `<a class="card" href="${name}.html" data-search="${hay}">` +
        `<h2><span data-lang="en">${esc(d.DISPLAYNAME)}</span>` +
        `<span data-lang="zh">${esc(zh[0] || d.DISPLAYNAME)}</span>${badge}</h2>` +
        `<p class="desc"><span data-lang="en">${esc(d.DESCRIPTION || '')}</span>` +
        `<span data-lang="zh">${esc(zh[1] || '')}</span></p>` +
        `<p class="obj"><span data-lang="en">${esc(d.OBJECTIVE || '')}</span>` +
        `<span data-lang="zh">${esc(zh[2] || '')}</span></p>` +
        `</a>`;
}).join('\n');

const index = `<!DOCTYPE html>
<html lang="en" data-lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Simon Tatham's Puzzles — web edition</title>
<script src="js/i18n-data.js"></script>
<script src="js/i18n-boot.js"></script>
<style>
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body {
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif;
    margin: 0;
    background: #f6f6f8;
    color: #1c1d21;
}
@media (prefers-color-scheme: dark) {
    body { background: #15171c; color: #e7e9ee; }
    a.card { background: rgba(255,255,255,0.04); }
}
header { text-align: center; padding: 2.2rem 1rem 0.6rem; }
h1 { font-size: 1.5rem; margin: 0 0 0.4rem; }
.sub { margin: 0.2rem auto; max-width: 46rem; opacity: 0.8; font-size: 0.95rem; }
.links { margin: 0.5rem 0 0; font-size: 0.9rem; }
a { color: #2b6cb0; }
@media (prefers-color-scheme: dark) { a { color: #8ab4f8; } }
#search {
    display: block;
    margin: 1.1rem auto 0.4rem;
    width: min(24rem, 86vw);
    padding: 0.5rem 0.8rem;
    font: inherit;
    border: 1px solid rgba(128,128,128,0.45);
    border-radius: 8px;
    background: transparent;
    color: inherit;
}
main {
    max-width: 1120px;
    margin: 0 auto;
    padding: 0.8rem 1rem 1.5rem;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(255px, 1fr));
    gap: 0.75rem;
}
a.card {
    display: block;
    padding: 0.85rem 1rem 0.95rem;
    border: 1px solid rgba(128,128,128,0.35);
    border-radius: 10px;
    background: rgba(128,128,128,0.06);
    text-decoration: none;
    color: inherit;
}
a.card:hover, a.card:focus-visible {
    border-color: currentColor;
    background: rgba(128,128,128,0.12);
}
.card h2 { margin: 0 0 0.3rem; font-size: 1.05rem; }
.card .desc { margin: 0 0 0.3rem; font-size: 0.85rem; opacity: 0.9; }
.card .obj { margin: 0; font-size: 0.8rem; opacity: 0.68; line-height: 1.35; }
.badge {
    font-size: 0.65rem;
    font-weight: normal;
    vertical-align: middle;
    border: 1px solid currentColor;
    border-radius: 99px;
    padding: 0.05rem 0.45rem;
    opacity: 0.75;
}
#nonematch { text-align: center; opacity: 0.7; padding: 2rem 1rem; }
#langtoggle {
    position: fixed;
    top: 6px;
    right: 8px;
    z-index: 10;
    font: inherit;
    font-size: 0.8rem;
    padding: 0.15em 0.5em;
}
html[data-lang="en"] [data-lang="zh"] { display: none; }
html[data-lang="zh"] [data-lang="en"] { display: none; }
footer {
    text-align: center;
    padding: 0.5rem 1rem 2.5rem;
    font-size: 0.85rem;
    opacity: 0.8;
    line-height: 1.6;
}
</style>
</head>
<body>
<header>
<h1><span data-lang="en">Simon Tatham's Portable Puzzle Collection</span><span data-lang="zh">Simon Tatham 的移动谜题集</span></h1>
<p class="sub">
<span data-lang="en">The web edition: ${gamelist.length} puzzles compiled to WebAssembly with Emscripten, ported from <a href="https://github.com/chrisboyle/sgtpuzzles">chrisboyle/sgtpuzzles</a> (the Android port of Simon Tatham's Puzzles).</span>
<span data-lang="zh">网页版：${gamelist.length} 个谜题，用 Emscripten 编译成 WebAssembly，移植自 <a href="https://github.com/chrisboyle/sgtpuzzles">chrisboyle/sgtpuzzles</a>（Simon Tatham 谜题的 Android 移植）。</span>
</p>
<p class="links">
<a href="https://www.chiark.greenend.org.uk/~sgtatham/puzzles/"><span data-lang="en">Simon's original site</span><span data-lang="zh">Simon 的原站</span></a>
&nbsp;·&nbsp;
<a href="https://github.com/YuanHao97/sgtpuzzles-web"><span data-lang="en">This port on GitHub</span><span data-lang="zh">GitHub 上的移植</span></a>
</p>
<input id="search" type="search" placeholder="Filter puzzles…"
       data-ph-en="Filter puzzles…" data-ph-zh="筛选谜题…"
       autocomplete="off" aria-label="Filter puzzles">
</header>
<button type="button" id="langtoggle">中文</button>
<main id="grid">
${cards}
</main>
<p id="nonematch" hidden><span data-lang="en">No puzzles match that filter.</span><span data-lang="zh">没有符合筛选的谜题。</span></p>
<footer>
<span data-lang="en">Puzzles by Simon Tatham. Web front end derived from the Emscripten support in the Puzzles source tree; touch support (drag, and long-press for right-click) added for this port.<br>Runs entirely offline in your browser — no accounts, no tracking, no server-side anything.</span>
<span data-lang="zh">谜题出自 Simon Tatham。网页前端基于谜题源码树中的 Emscripten 支持；触控支持（拖动、长按相当于右键）为此移植新增。<br>完全在浏览器里离线运行——没有账号、没有跟踪、没有任何服务端。</span>
</footer>
<script>
(function () {
    var search = document.getElementById('search');
    var cards = Array.prototype.slice.call(document.querySelectorAll('a.card'));
    var nonematch = document.getElementById('nonematch');
    function apply() {
        var q = search.value.trim().toLowerCase();
        var shown = 0;
        cards.forEach(function (card) {
            var hit = !q || card.getAttribute('data-search').indexOf(q) !== -1;
            card.style.display = hit ? '' : 'none';
            if (hit) shown++;
        });
        nonematch.hidden = shown !== 0;
    }
    search.addEventListener('input', apply);
})();
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, 'index.html'), index);

console.log(`index.html written (${gamelist.length} puzzles)`);
console.log(`${gameFiles.length} puzzle pages generated`);
console.log(`js/ contains ${fs.readdirSync(jsDir).length} files`);
