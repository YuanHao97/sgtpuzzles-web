/*
 * i18n: runtime language selection for the non-Android builds.
 *
 * The engine marks translatable strings with _(), which on these
 * platforms maps to i18n_gettext(). The Chinese translations live in
 * i18n_zh_table[], generated from src/po/zh.tsv by tools/po2c.js; the
 * frontend (emccpre.js / i18n-boot.js) calls i18n_set_lang() when the
 * user switches language, and then forces a redraw so that anything
 * already drawn in the old language gets replaced.
 */

#include "puzzles.h"
#include <string.h>

#ifndef ANDROID

static int i18n_lang = 0;   /* 0 = English, 1 = Chinese */

void i18n_set_language(int lang)
{
    i18n_lang = lang ? 1 : 0;
}

int i18n_get_language(void)
{
    return i18n_lang;
}

const char *i18n_gettext(const char *s)
{
    int lo, hi, mid;

    if (i18n_lang != 1)
        return s;

    lo = 0;
    hi = i18n_zh_table_len - 1;
    while (lo <= hi) {
        int c;
        mid = (lo + hi) / 2;
        c = strcmp(s, i18n_zh_table[mid].id);
        if (c == 0)
            return i18n_zh_table[mid].zh;
        if (c < 0)
            hi = mid - 1;
        else
            lo = mid + 1;
    }
    return s;
}

#endif