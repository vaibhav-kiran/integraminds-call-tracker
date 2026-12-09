#!/bin/sh
set -e
DIR="$(dirname "$0")/../android/app/src/main/cpp/whisper.cpp"
[ -f "$DIR/CMakeLists.txt" ] && exit 0
git clone --depth 1 --branch v1.9.6 https://github.com/ggml-org/whisper.cpp "$DIR"
