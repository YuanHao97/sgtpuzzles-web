#!/usr/bin/env node
/*
 * smoketest.js: load the generated site in headless Chrome and check
 * that the index page and a few puzzle pages actually come up:
 * no JS errors, the menu and canvas appear, and a click is handled.
 * Also checks the Chinese mode: language switch, translated chrome,
 * instructions and status bar.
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

    // --- Chinese mode ---
    await page.evaluateOnNewDocument(() => {
        try { localStorage.setItem('sgt-lang', 'zh'); } catch (e) { }
    });

    errors = [];
    await page.goto(`${base}/index.html`, { waitUntil: 'networkidle0' });
    const zhIndex = await page.evaluate(() => ({
        h1: document.querySelector('h1').innerText.trim(),
        firstCard: document.querySelector('a.card h2').innerText.trim(),
        toggle: document.getElementById('langtoggle').innerText.trim(),
        placeholder: document.getElementById('search').placeholder,
        lang: document.documentElement.getAttribute('data-lang'),
    }));
    console.log(`index zh: ${JSON.stringify(zhIndex)} errors: ${errors.length ? JSON.stringify(errors) : 'none'}`);
    if (zhIndex.lang !== 'zh') errors.push('index: data-lang not zh');
    if (!/移动谜题集/.test(zhIndex.h1)) errors.push(`index zh h1: ${zhIndex.h1}`);
    if (zhIndex.firstCard !== '黑盒') errors.push(`index zh card: ${zhIndex.firstCard}`);
    if (zhIndex.toggle !== 'English') errors.push(`index zh toggle: ${zhIndex.toggle}`);
    if (zhIndex.placeholder !== '筛选谜题…') errors.push(`index zh placeholder: ${zhIndex.placeholder}`);

    errors = [];
    await page.goto(`${base}/blackbox.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(
        () => {
            const m = document.getElementById('puzzle');
            return m && m.style.display !== 'none';
        },
        { timeout: 20000 }
    );
    const zhGame = await page.evaluate(() => {
        // The text of whichever data-lang span is currently visible
        // inside the element (innerText alone is unreliable for
        // elements inside a collapsed submenu).
        const shown = sel => {
            const e = document.querySelector(sel);
            if (!e) return null;
            if (e.hasAttribute('data-lang') &&
                getComputedStyle(e).display === 'none')
                return null;
            for (const s of e.querySelectorAll('span[data-lang]'))
                if (getComputedStyle(s).display !== 'none')
                    return s.textContent.trim();
            return e.textContent.trim();
        };
        return {
            title: document.title,
            newBtn: shown('#new'),
            specificBtn: shown('#specific'),
            enInstr: shown('div[data-lang="en"]'),
            zhInstr: shown('div[data-lang="zh"]'),
            statusbar: (document.getElementById('statusbar').textContent || '').slice(0, 40),
            lang: document.documentElement.getAttribute('data-lang'),
        };
    });
    console.log(`blackbox zh: ${JSON.stringify(zhGame)} errors: ${errors.length ? JSON.stringify(errors) : 'none'}`);
    if (zhGame.lang !== 'zh') errors.push('game: data-lang not zh');
    if (!/黑盒/.test(zhGame.title)) errors.push(`game zh title: ${zhGame.title}`);
    if (!zhGame.newBtn || !/新游戏/.test(zhGame.newBtn)) errors.push(`game zh menu: ${zhGame.newBtn}`);
    if (!zhGame.specificBtn || !/输入局面/.test(zhGame.specificBtn)) errors.push(`game zh menu: ${zhGame.specificBtn}`);
    if (zhGame.enInstr !== null) errors.push('game zh: en instructions still shown');
    if (!zhGame.zhInstr || !/光束/.test(zhGame.zhInstr)) errors.push(`game zh instructions: ${zhGame.zhInstr}`);
    if (!/[\u4e00-\u9fff]/.test(zhGame.statusbar)) errors.push(`game zh statusbar: ${zhGame.statusbar}`);

    // Toggle back to English.
    errors = [];
    await page.click('#langtoggle');
    await new Promise(r => setTimeout(r, 300));
    const backEn = await page.evaluate(() => {
        const btn = document.getElementById('new');
        let newBtn = null;
        for (const s of btn.querySelectorAll('span[data-lang]'))
            if (getComputedStyle(s).display !== 'none')
                newBtn = s.textContent.trim();
        return {
            lang: document.documentElement.getAttribute('data-lang'),
            newBtn: newBtn,
            toggle: document.getElementById('langtoggle').innerText.trim(),
            stored: localStorage.getItem('sgt-lang'),
        };
    });
    console.log(`blackbox back to en: ${JSON.stringify(backEn)} errors: ${errors.length ? JSON.stringify(errors) : 'none'}`);
    if (backEn.lang !== 'en' || backEn.stored !== 'en') errors.push('toggle back failed');
    if (!/New/.test(backEn.newBtn)) errors.push(`toggle back menu: ${backEn.newBtn}`);
    if (backEn.toggle !== '中文') errors.push(`toggle back label: ${backEn.toggle}`);

    await browser.close();
    console.log('smoketest done');
})().catch(e => { console.error(e); process.exit(1); });
