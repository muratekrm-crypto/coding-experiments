import json
from pathlib import Path

import pytest

from avm_pipeline import textnorm

VECTORS = json.loads(
    (Path(__file__).resolve().parents[2] / "data" / "testvectors" / "turkish_normalization.json").read_text(encoding="utf-8")
)


@pytest.mark.parametrize("raw,expected", VECTORS["lower"])
def test_tr_lower(raw, expected):
    assert textnorm.tr_lower(raw) == expected


@pytest.mark.parametrize("raw,expected", VECTORS["upper"])
def test_tr_upper(raw, expected):
    assert textnorm.tr_upper(raw) == expected


@pytest.mark.parametrize("raw,expected", VECTORS["fold"])
def test_fold(raw, expected):
    assert textnorm.fold(raw) == expected


@pytest.mark.parametrize("raw,expected", VECTORS["core_key"])
def test_core_key(raw, expected):
    assert textnorm.core_key(raw) == expected


@pytest.mark.parametrize("raw,expected", VECTORS["compact_key"])
def test_compact_key(raw, expected):
    assert textnorm.compact_key(raw) == expected


def test_python_lower_is_wrong_for_turkish():
    # Documents why tr_lower exists: the built-in mapping loses the dotless ı
    # and leaves a stray combining dot after İ.
    assert "ISPARTA".lower() == "isparta"
    assert "İ".lower() != "i"
    assert textnorm.tr_lower("İ") == "i"


def test_fold_never_changes_stored_names():
    name = "Kahve Dünyası"
    textnorm.fold(name)
    assert name == "Kahve Dünyası"


def test_strong_tokens_ignore_generic_words():
    assert textnorm.strong_tokens("Maltepe Park AVM") == {"maltepe"}
    assert textnorm.strong_tokens("İstanbul Outlet Park") == set()
