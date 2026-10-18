#!/usr/bin/env bash
# Download the benchmark models from GitHub releases (k2-fsa/sherpa-onnx and
# tarepan/SpeechMOS). No Hugging Face access is needed.
#
#   ./fetch_models.sh            # everything (~3.5 GB)
#   ./fetch_models.sh kokoro     # only what narrate.py needs by default
#   ./fetch_models.sh supertonic # the male-voice alternative (supertonic3:M1)
#
# Models go to $TTS_MODELS (default /home/user/tts-work/models); each archive is
# extracted into its own directory.
set -u
ROOT=${TTS_MODELS:-/home/user/tts-work/models}
BASE=https://github.com/k2-fsa/sherpa-onnx/releases/download

fetch() {  # tag file
  local tag=$1 file=$2 name=${2%.tar.bz2}
  local dir=$ROOT/${name%.onnx}
  if [[ -e $dir/.done ]]; then echo "skip $file"; return; fi
  mkdir -p "$dir"
  echo "$(date +%T) downloading $file"
  if ! curl -fL -sS --retry 3 --retry-delay 5 -o "$dir/$file" "$BASE/$tag/$file"; then
    echo "FAILED $file"; return 1
  fi
  if [[ $file == *.tar.bz2 ]]; then
    tar xjf "$dir/$file" -C "$dir" && rm -f "$dir/$file"
  fi
  touch "$dir/.done"
  echo "$(date +%T) ok $file ($(du -sh "$dir" | cut -f1))"
}

kokoro() {
  fetch tts-models kokoro-multi-lang-v1_0.tar.bz2
}

supertonic() {
  fetch tts-models sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
}

everything() {
  kokoro
  supertonic
  fetch tts-models kokoro-int8-multi-lang-v1_0.tar.bz2
  fetch tts-models sherpa-onnx-pocket-tts-int8-2026-01-26.tar.bz2
  fetch tts-models sherpa-onnx-pocket-tts-2026-01-26.tar.bz2
  fetch tts-models kitten-mini-en-v0_8.tar.bz2
  fetch tts-models vits-piper-en_US-ryan-high.tar.bz2
  fetch tts-models vits-piper-en_US-lessac-high.tar.bz2
  fetch tts-models vits-piper-en_GB-alan-medium.tar.bz2
  fetch tts-models vits-piper-en_GB-cori-high.tar.bz2
  fetch tts-models matcha-icefall-en_US-ljspeech.tar.bz2
  fetch vocoder-models vocos-22khz-univ.onnx
  fetch tts-models sherpa-onnx-zipvoice-distill-int8-zh-en-emilia.tar.bz2
  fetch vocoder-models vocos_24khz.onnx
  # evaluation: ASR judge and MOS predictor
  fetch asr-models sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2
  if [[ ! -e $ROOT/utmos22/utmos22_strong_step7459_v1.pt ]]; then
    mkdir -p "$ROOT/utmos22"
    curl -fL -sS --retry 3 -o "$ROOT/utmos22/utmos22_strong_step7459_v1.pt" \
      https://github.com/tarepan/SpeechMOS/releases/download/v1.0.0/utmos22_strong_step7459_v1.pt
  fi
}

case ${1:-all} in
  kokoro) kokoro ;;
  supertonic) supertonic ;;
  all) everything ;;
  *) echo "usage: $0 [all|kokoro|supertonic]"; exit 2 ;;
esac
