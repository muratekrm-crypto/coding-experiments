from avm_pipeline.registry.grade import assess, looks_like_plan_file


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
    assert looks_like_plan_file("https://x.test/kroki.jpg")
    assert not looks_like_plan_file("https://x.test/upi/marka/full-moon-R9JFL.webp")
    assert not looks_like_plan_file("https://x.test/assets/images/kat-plani-banner.jpg")
    assert not looks_like_plan_file("https://x.test/uploads/2023/02/M-G-logo-01.svg")
    assert not looks_like_plan_file("https://x.test/images/iletisim_map_bg.png")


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
