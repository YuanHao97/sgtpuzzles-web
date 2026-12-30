#!/usr/bin/env node
/*
 * smoketest.js: load the generated site in headless Chrome and check
 * that the index page and a few puzzle pages actually come up:
 * no JS errors, the menu and canvas appear, and a click is handled.
 *
 * Usage: node tools/smoketest.js [baseURL]
 */
const puppeteer = require('puppeteer');

const base = process.argv[2] || 'http://127.0.0.1:8321';
const games = ['blackbox', 'loopy', 'group', 'rect', 'mines', 'tracks', 'keen'];

(async () => {
    const browser = await puppeteer.launch({
        headless: 'shell',
        args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    });
    const page = await browser.newPage();
    let errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));

    // --- index page ---
    await page.goto(`${base}/index.html`, { waitUntil: 'networkidle0' });
    const cards = await page.$$eval('a.card', els => els.length);
    const firstCard = await page.$eval('a.card', a => a.getAttribute('href'));
    console.log(`index: ${cards} cards, first -> ${firstCard}`);
    if (cards !== 41) errors.push(`expected 41 cards, got ${cards}`);

    // filter check
    await page.type('#search', 'loop');
    const visible = await page.$$eval('a.card', els =>
        els.filter(e => e.style.display !== 'none').map(e => e.querySelector('h2').textContent));
    console.log(`filter "loop" -> ${JSON.stringify(visible)}`);

    // --- puzzle pages ---
    for (const game of games) {
        errors = [];
        await page.goto(`${base}/${game}.html`, { waitUntil: 'networkidle0' });
        await page.waitForFunction(
            () => {
                const m = document.getElementById('puzzle');
                return m && m.style.display !== 'none';
            },
            { timeout: 20000 }
        );
        const info = await page.evaluate(() => {
            const c = document.getElementById('puzzlecanvas');
            const sb = document.getElementById('statusbar');
            return {
                canvas: `${c.width}x${c.height} (css ${c.offsetWidth}x${c.offsetHeight})`,
                menu: !!document.getElementById('gamemenu'),
                gametypes: document.getElementById('gametype').children.length,
                statusbar: sb ? (sb.textContent || '(empty)').slice(0, 40) : '(removed)',
            };
        });
        // Click in the middle of the canvas, and drag across it, to
        // make sure the event plumbing works.
        const box = await page.$eval('#puzzlecanvas', c => {
            const r = c.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height };
        });
        await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2);
        await page.mouse.move(box.x + box.w * 0.3, box.y + box.h * 0.3);
        await page.mouse.down();
        await page.mouse.move(box.x + box.w * 0.7, box.y + box.h * 0.7, { steps: 5 });
        await page.mouse.up();
        await new Promise(r => setTimeout(r, 250));
        console.log(`${game}: ${JSON.stringify(info)} errors: ${errors.length ? JSON.stringify(errors) : 'none'}`);
    }

    await browser.close();
    console.log('smoketest done');
})().catch(e => { console.error(e); process.exit(1); });