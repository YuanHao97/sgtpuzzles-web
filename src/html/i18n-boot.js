/*
 * i18n-boot.js: language boot for the puzzle pages.
 *
 * Loaded from <head>, before the body renders, so that the page paints
 * in the stored language without a flash. The actual strings live in
 * two places: static chrome and instructions are emitted as
 * data-lang="en"/"zh" spans by jspage.pl and shown/hidden with CSS,
 * while JS-generated text (dialogs, titles, the toggle's own label)
 * looks things up through window.sgtT() in the window.SGT_I18N data
 * that gen-site.js writes to js/i18n-data.js.
 *
 * The choice is stored in localStorage and defaults to the browser
 * language. Switching also tells the C side (i18n_set_lang) so that
 * engine strings and the status bar follow along.
 */
(function () {
    var data = window.SGT_I18N || {};
    var lang, stored;
    try { stored = localStorage.getItem('sgt-lang'); } catch (e) { }
    lang = (stored === 'zh' || stored === 'en') ? stored
        : ((((navigator.language || 'en') + '').slice(0, 2)) === 'zh'
           ? 'zh' : 'en');

    function gameName(l) {
        var g = document.documentElement.getAttribute('data-game');
        var games = (data[l] || {}).games;
        if (games && games[g])
            return games[g][0];
        return null;
    }

    function apply(l) {
        document.documentElement.setAttribute('data-lang', l);
        var title = l === 'zh' ? (gameName('zh')
                                  ? gameName('zh') + ' — ' + (data.zh.collection || '')
                                  : data.zh.title)
            : document.documentElement.getAttribute('data-title-en');
        if (title)
            document.title = title;
        var btn = document.getElementById('langtoggle');
        if (btn)
            btn.textContent = (l === 'zh') ? 'English' : '中文';
        var search = document.getElementById('search');
        if (search) {
            var ph = search.getAttribute('data-ph-' + l);
            if (ph) search.placeholder = ph;
        }
    }

    window.sgtLang = function () { return lang; };
    window.sgtT = function (key, fallback) {
        var d = data[lang];
        if (d && d[key] !== undefined)
            return d[key];
        return fallback;
    };
    window.sgtSetLang = function (l) {
        if (l !== 'zh' && l !== 'en')
            return;
        lang = l;
        try { localStorage.setItem('sgt-lang', l); } catch (e) { }
        apply(l);
        document.dispatchEvent(new CustomEvent('sgt-lang',
                                               { detail: { lang: l } }));
        if (window.Module && Module._i18n_set_lang)
            Module._i18n_set_lang(l === 'zh' ? 1 : 0);
    };
    window.sgtToggleLang = function () {
        window.sgtSetLang(lang === 'zh' ? 'en' : 'zh');
    };

    apply(lang);
    document.addEventListener('DOMContentLoaded', function () {
        var btn = document.getElementById('langtoggle');
        if (btn)
            btn.addEventListener('click', window.sgtToggleLang);
        apply(lang);
    });
})();