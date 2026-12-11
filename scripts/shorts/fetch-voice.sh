#!/usr/bin/env bash
# A story short's voice (src/shorts): Kokoro-82M v1.0 (Apache-2.0, hexgrad), an open text-to-speech model,
# and its 28 English voices, into a folder outside the repo (default ~/.cache/shorts-kokoro), with a Python venv that
# runs it (kokoro-onnx, MIT). The weights come through npm, which sessions here can reach:
#   kokoro-q8-shards@1.0.0       onnx-community's model_quantized.onnx in 6 pieces, joined and checked by its sha256
#   @beatsheet/voice-kokoro@0.3.0  the voice files (voices/*.bin, byte-identical to onnx-community's), checked by SHA256SUMS
# Nothing here is executed from the downloads: only their data files are read.
#
#   bash scripts/shorts/fetch-voice.sh [dir]
set -euo pipefail
DIR="${1:-${KOKORO_DIR:-$HOME/.cache/shorts-kokoro}}"
MODEL_SHA=fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478
mkdir -p "$DIR/dl"
cd "$DIR/dl"
if [ ! -f "$DIR/kokoro-q8.onnx" ]; then
  npm pack kokoro-q8-shards@1.0.0 --silent >/dev/null
  mkdir -p q8 && tar xzf kokoro-q8-shards-1.0.0.tgz -C q8
  cat q8/package/kokoro-q8.part{0,1,2,3,4,5}.bin > "$DIR/kokoro-q8.onnx"
fi
echo "$MODEL_SHA  $DIR/kokoro-q8.onnx" | sha256sum -c -
if [ ! -f "$DIR/voices.npz" ]; then
  npm pack @beatsheet/voice-kokoro@0.3.0 --silent >/dev/null
  mkdir -p vk && tar xzf beatsheet-voice-kokoro-0.3.0.tgz -C vk
  (cd vk/package/voices && sha256sum -c --quiet SHA256SUMS)
fi
if [ ! -x "$DIR/venv/bin/python" ]; then
  python3 -m venv "$DIR/venv"
  "$DIR/venv/bin/pip" install -q kokoro-onnx==0.6.1 soundfile scipy
fi
if [ ! -f "$DIR/voices.npz" ]; then
  "$DIR/venv/bin/python" -I - "$DIR/dl/vk/package/voices" "$DIR/voices.npz" <<'PY'
import glob, os, sys
import numpy as np
src, out = sys.argv[1], sys.argv[2]
np.savez(out, **{os.path.basename(f)[:-4]: np.fromfile(f, dtype=np.float32).reshape(510, 1, 256) for f in sorted(glob.glob(f"{src}/*.bin"))})
PY
fi
echo "Kokoro ready in $DIR"
