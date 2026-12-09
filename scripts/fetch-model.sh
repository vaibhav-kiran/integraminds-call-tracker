#!/bin/sh
# Bundles the on-device speech model into the APK so transcription works offline from first install.
set -e
DIR="$(dirname "$0")/../android/app/src/main/assets/models"
FILE="$DIR/ggml-base.bin"
SHA="60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe"
mkdir -p "$DIR"
check() { [ "$(shasum -a 256 "$FILE" | cut -d' ' -f1)" = "$SHA" ]; }
[ -f "$FILE" ] && check && exit 0
curl -fL --retry 3 -o "$FILE.part" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin
mv "$FILE.part" "$FILE"
check || { echo "ggml-base.bin checksum mismatch" >&2; rm -f "$FILE"; exit 1; }
