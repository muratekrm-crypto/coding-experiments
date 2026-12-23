"""Where things are. Both places can be moved with environment variables."""
import os, sys, tempfile
from pathlib import Path

SR = 44100
HERE = Path(__file__).resolve().parents[1]              # art/music
GAME = HERE.parents[1]                                  # supermarket-game
OUT = GAME / "public" / "audio" / "music"
SHEETS = HERE / "sheets"

_temp = Path(tempfile.gettempdir()) / "small-change-music"
SAMPLES = Path(os.environ.get("MUSIC_SAMPLES", _temp / "instruments"))       # holds the folders vsco, vcsl, freepats
CACHE = Path(os.environ.get("MUSIC_CACHE", _temp / "cache"))
CACHE.mkdir(parents=True, exist_ok=True)

VSCO = SAMPLES / "vsco"
VCSL = SAMPLES / "vcsl" / "VCSL-1.2.2-RC"
FREEPATS = SAMPLES / "freepats"

os.environ.setdefault("NUMBA_CACHE_DIR", str(CACHE / "numba"))
sys.dont_write_bytecode = True
