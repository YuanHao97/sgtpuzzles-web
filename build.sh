#!/bin/sh
#
# Rebuild the whole web edition from source.
#
# Requirements: emsdk with Emscripten installed (~/emsdk by default, or
# anywhere EMSDK points at), plus cmake, ninja, perl and node on PATH.
#
# The generated site lives in the repository root (index.html,
# <puzzle>.html pages and js/) so that GitHub Pages can serve it
# directly from the main branch.

set -eu
cd "$(dirname "$0")"

# Emscripten toolchain.
if [ -z "${EMSDK:-}" ] && [ -f "$HOME/emsdk/emsdk_env.sh" ]; then
    . "$HOME/emsdk/emsdk_env.sh"
fi
if [ -z "${EMSDK:-}" ]; then
    echo "build.sh: EMSDK is not set and ~/emsdk/emsdk_env.sh was not found." >&2
    exit 1
fi
if ! command -v emcmake >/dev/null 2>&1 && [ -x "$EMSDK/upstream/emscripten/emcmake" ]; then
    PATH="$EMSDK/upstream/emscripten:$PATH"
    export PATH
fi

# Configure, unless already configured (subsequent builds are incremental).
if [ ! -f build/build.ninja ]; then
    # emcmake fills in the Emscripten toolchain file and compilers.
    emcmake cmake -G Ninja -B build \
        -DCMAKE_BUILD_TYPE=MinSizeRel \
        -DPUZZLES_ENABLE_UNFINISHED=group \
        -DMIN_FIREFOX_VERSION=79 -DMIN_CHROME_VERSION=85 \
        src
fi

cmake --build build -j

# Assemble the static site: js/ assets, one page per puzzle, index.html.
node tools/gen-site.js
