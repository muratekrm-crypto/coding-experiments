"""Every character of every map label must have a glyph the app hosts.

MapLibre draws a label with unknown characters left out and says nothing. A
shop called "Café" would appear as "Caf": a brand name altered by the map.
"""

import json

from avm_pipeline.pack.build import FONTS_DIR, glyph_ids, hosted_glyphs, labels_without_glyphs
from avm_pipeline.vault import REPO_ROOT


def test_the_glyph_files_are_read_correctly():
    basic_latin = glyph_ids((FONTS_DIR / "Noto Sans Medium" / "0-255.pbf").read_bytes())
    assert {ord(c) for c in "AZaz09 &-.'"} <= basic_latin
    assert all(code < 256 for code in basic_latin)
    extended = glyph_ids((FONTS_DIR / "Noto Sans Medium" / "256-511.pbf").read_bytes())
    assert all(256 <= code < 512 for code in extended)


def test_turkish_letters_are_hosted_in_every_font():
    glyphs = hosted_glyphs()
    for ch in "ÇçĞğİıÖöŞşÜüÂâÎîÛû":
        assert ord(ch) in glyphs, ch


def test_names_are_checked_character_by_character():
    glyphs = hosted_glyphs()
    places = [
        {"id": "a", "name": {"tr": "Çağdaş Işık Kırtasiye", "en": "Çağdaş Işık Stationery"}, "unit_number": "Z-12"},
        {"id": "b", "name": {"tr": "Café Demo™", "en": "Café Demo™"}},
        {"id": "c", "gate_label": "Kapı 3 🚪", "name": None},
    ]
    problems = labels_without_glyphs(places, glyphs)
    assert len(problems) == 2
    assert any("U+2122" in p and "(b)" in p for p in problems)      # the trade-mark sign
    assert any("U+1F6AA" in p and "(c)" in p for p in problems)     # an emoji
    assert not any("(a)" in p for p in problems)                    # Turkish and "é" are fine


def test_the_sample_venue_has_no_label_the_map_cannot_draw():
    pack = json.loads((REPO_ROOT / "apps" / "web" / "public" / "packs" / "demo-avm.json").read_text(encoding="utf-8"))
    assert labels_without_glyphs(pack["places"], hosted_glyphs()) == []
