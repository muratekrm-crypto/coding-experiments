from avm_pipeline.registry.grade import assess, looks_like_plan_file, plan_file_kind


def page(kind="home", **kw):
    base = {"url": f"https://example-avm.test/{kind}", "kind": kind, "status": 200, "sha256": "x", "bytes": 1,
            "text_chars": 2000, "title": "Örnek AVM", "inline_svg": [], "svg_files": [], "image_map_areas": 0,
            "raster_plans": [], "pdf_plans": [], "vendors": [], "map_libraries": [], "store_links": 0,
            "floor_labels": [], "floor_label_mentions": 0, "unit_number_mentions": 0, "embedded_data": [],
            "js_shell": False, "canvas": 0, "iframes": []}
    base.update(kw)
    return base


def probe(*pages, plan_files=()):
    return {"mall_id": "x", "probed_at": "2026-11-17T00:00:00Z", "website": "https://example-avm.test/",
            "attempts": [], "pages": list(pages), "plan_files": list(plan_files)}


def test_plan_file_names():
    assert looks_like_plan_file("https://x.test/wp-content/uploads/2024/05/Airport-Zemin-Kat-Plan.jpg")
    assert looks_like_plan_file("https://x.test/uploads/kat_plan/-3.jpg")
    assert looks_like_plan_file("https://x.test/wp-content/uploads/2021/09/1.-kat-01-01.jpg")
    assert looks_like_plan_file("https://x.test/r/w-500_h-250_zc-2/kat-planlari/b1/39-b1-705x298.png")
    assert not looks_like_plan_file("https://x.test/upi/marka/full-moon-R9JFL.webp")
    assert not looks_like_plan_file("https://x.test/assets/images/kat-plani-banner.jpg")
    assert not looks_like_plan_file("https://x.test/uploads/2023/02/M-G-logo-01.svg")
    assert not looks_like_plan_file("https://x.test/images/iletisim_map_bg.png")


def test_store_logos_in_a_folder_named_after_floor_plans_are_not_plans():
    # Seen on a real site: 165 × 71 px brand logos served from ".../logos/ort/byk-katplanlari-<brand>.png".
    assert plan_file_kind("https://x.test/r/w-165_h-71_zc-2/logos/ort/byk-katplanlari-ornek.png") is None
    assert plan_file_kind("https://x.test/wp-content/uploads/2024/05/Zemin-Kat-Plan-150x150.jpg") is None
    assert plan_file_kind("https://x.test/wp-content/uploads/2024/05/Zemin-Kat-Plan-1024x768.jpg") == "plan"


def test_a_sketch_may_or_may_not_be_a_floor_plan():
    # "Kroki" is a sketch — as often of the way to the mall as of a floor.
    assert plan_file_kind("https://x.test/kroki.jpg") == "ambiguous"
    assert not looks_like_plan_file("https://x.test/kroki.jpg")
    sketch = page("home", raster_plans=["https://x.test/kroki.jpg"])
    directory = page("directory", store_links=80, floor_label_mentions=90)
    unseen = assess(probe(sketch, directory), True, file_checks={})
    assert unseen["grade"] == "D"
    assert "look at https://x.test/kroki.jpg" in unseen["needs"]
    seen = {"https://x.test/kroki.jpg": {"url": "https://x.test/kroki.jpg", "is_floor_plan": True, "note": "plan of one floor",
                                         "note_by": "reviewer", "fetched_at": "2026-11-17T00:00:00Z"}}
    assert assess(probe(sketch, directory), True, file_checks=seen)["grade"] == "C"


def test_a_file_that_was_looked_at_and_is_not_a_plan_does_not_count():
    url = "https://x.test/uploads/Zemin-Kat-Plan.jpg"
    plan = page("floorplan", raster_plans=[url])
    directory = page("directory", store_links=80, floor_label_mentions=90)
    by_name = assess(probe(page(), plan, directory), True, file_checks={})
    assert by_name["grade"] == "C" and by_name["grade_confidence"] == "low"
    assert "none was looked at" in by_name["grade_basis"]
    checked = {url: {"url": url, "is_floor_plan": False, "note": "a photograph of the atrium", "note_by": "reviewer",
                     "fetched_at": "2026-11-17T00:00:00Z"}}
    rejected = assess(probe(page(), plan, directory), True, file_checks=checked)
    assert rejected["grade"] == "D"
    assert any("not a floor plan" in e["what"] for e in rejected["grade_evidence"])
    confirmed = assess(probe(page(), plan, directory), True, file_checks={url: {**checked[url], "is_floor_plan": True}})
    assert confirmed["grade"] == "C" and confirmed["grade_confidence"] == "medium"


def test_store_list_page_that_could_not_be_counted_is_d_not_e():
    a = assess(probe(page(), page("directory", store_links=0)), True, file_checks={})
    assert a["grade"] == "D" and a["grade_confidence"] == "low"
    assert "could not be counted" in a["grade_basis"] and "look at the store list" in a["needs"]


def test_no_website_is_not_assessed():
    a = assess(None, has_candidates=False)
    assert a["grade"] == "?" and "manual search" in a["needs"][0]


def test_unreachable_site_is_not_assessed_and_never_graded_e():
    a = assess({"mall_id": "x", "website": None, "pages": [], "plan_files": [],
                "attempts": [{"url": "http://x.test/", "outcome": "unreachable", "reason": "connection reset by the host"}]}, True)
    assert a["grade"] == "?"
    assert "Türkiye" in a["needs"][0]


def test_interactive_platform_is_b():
    a = assess(probe(page(), page("floorplan", iframes=["https://map-gateway.mallframe.com/tr/malls/abc/v2/map"])), True)
    assert a["grade"] == "B" and "Mallframe" in a["interactive_map_platform"]


def test_styled_street_map_frame_is_not_an_indoor_map():
    a = assess(probe(page(), page("contact", iframes=["https://snazzymaps.com/embed/1234"])), True)
    assert a["grade"] == "E"


def test_logo_svg_is_not_a_vector_plan():
    a = assess(probe(page(), plan_files=[{"url": "https://x.test/uploads/M-G-logo-01.svg", "shapes": 249, "with_ids": 11}]), True)
    assert a["grade"] == "E"


def test_raster_plan_with_directory_is_c_and_directory_only_is_d():
    plan = page("floorplan", raster_plans=["https://x.test/uploads/Zemin-Kat-Plan.jpg"])
    directory = page("directory", store_links=80, floor_label_mentions=90)
    assert assess(probe(page(), plan, directory), True)["grade"] == "C"
    assert assess(probe(page(), directory), True)["grade"] == "D"


def test_floor_plan_page_without_readable_plan_is_not_assessed():
    a = assess(probe(page(), page("floorplan")), True)
    assert a["grade"] == "?" and "browser" in a["needs"][0]


def test_grade_a_is_never_assigned_by_the_survey():
    for p in (probe(page("floorplan", iframes=["https://webnav.poilabs.com/?placeId=1"])), probe(page())):
        assert assess(p, True)["grade"] != "A"
