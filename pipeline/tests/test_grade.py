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


# --- pages that only exist once scripts have run (browser_check.py) ----------

def shell_probe():
    """A site whose pages are empty without scripts."""
    shell = page("home", text_chars=40, js_shell=True)
    return probe(shell)


def rendered(*pages, day="2026-11-30"):
    return {"mall_id": "x", "checked_on": day, "pages": list(pages)}


def shown(kind="floorplan", **kw):
    base = {"id": f"x--{kind}", "kind": kind, "url": f"https://example-avm.test/{kind}", "http_status": 200, "error": None,
            "svg_shapes": 0, "svg_text_labels": 0, "canvases": 0, "indoor_map_host": None, "store_links": 0,
            "screenshot_note": None, "screenshot_note_by": None, "is_floor_plan": None, "plan_form": None}
    base.update(kw)
    return base


LOOKED = {"screenshot_note": "Screenshot looked at on 2026-11-30: unit-level plan with a floor selector.",
          "screenshot_note_by": "reviewer"}


def test_script_rendered_site_is_not_assessed_without_a_browser():
    assert assess(shell_probe(), True, file_checks={})["grade"] == "?"


def test_a_rendered_plan_counts_only_after_somebody_looked_at_it():
    many_shapes = shown(svg_shapes=900, svg_text_labels=120)
    unseen = assess(shell_probe(), True, file_checks={}, rendered=rendered(many_shapes))
    assert unseen["grade"] == "?"  # 900 shapes prove nothing: a logo once had 249
    seen = assess(shell_probe(), True, file_checks={},
                  rendered=rendered(shown(svg_shapes=900, svg_text_labels=120, is_floor_plan=True, plan_form="vector", **LOOKED)))
    assert seen["grade"] == "B"
    assert seen["grade_confidence"] == "low"
    assert "headless browser on 2026-11-30" in seen["grade_basis"]
    assert not any("browser-based check" in need for need in seen["needs"])
    assert any("have a person confirm" in need for need in seen["needs"])
    assert any("900 SVG shapes" in e["what"] for e in seen["grade_evidence"])


def test_a_rendered_raster_plan_is_c_not_b():
    result = assess(shell_probe(), True, file_checks={},
                    rendered=rendered(shown(is_floor_plan=True, plan_form="raster", **LOOKED)))
    assert result["grade"] == "C"
    assert "raster" in result["floor_plan_form"]


def test_a_rendered_store_list_is_d():
    result = assess(shell_probe(), True, file_checks={}, rendered=rendered(shown("directory", store_links=64)))
    assert result["grade"] == "D"
    assert result["grade_confidence"] == "low"
    assert result["directory"]["store_links_on_one_page"] == 64
    assert "rendered by script" in result["grade_basis"]


def test_too_few_rendered_store_links_change_nothing():
    assert assess(shell_probe(), True, file_checks={}, rendered=rendered(shown("directory", store_links=5)))["grade"] == "?"


def test_nothing_found_is_e_only_when_every_screenshot_was_looked_at():
    empty = shown("home", **LOOKED, is_floor_plan=False)
    assert assess(shell_probe(), True, file_checks={}, rendered=rendered(empty))["grade"] == "E"
    not_looked = shown("home")
    assert assess(shell_probe(), True, file_checks={}, rendered=rendered(not_looked))["grade"] == "?"


def test_a_page_that_failed_to_load_changes_nothing():
    broken = shown(error="Timeout 45000ms exceeded", is_floor_plan=True, **LOOKED)
    assert assess(shell_probe(), True, file_checks={}, rendered=rendered(broken))["grade"] == "?"


def test_a_grade_settled_by_the_html_is_not_touched_by_the_browser_check():
    interactive = page("floorplan", vendors=["Mallframe (interactive mall map platform)"])
    html_b = assess(probe(page(), interactive), True, file_checks={})
    with_browser = assess(probe(page(), interactive), True, file_checks={},
                          rendered=rendered(shown(is_floor_plan=False, **LOOKED)))
    assert html_b["grade"] == with_browser["grade"] == "B"
    assert with_browser["grade_basis"] == html_b["grade_basis"]


def test_plan_page_that_turns_out_to_be_no_plan_leaves_a_directory_site_at_d():
    plan_page = page("floorplan")
    directory = page("directory", store_links=80, floor_label_mentions=90)
    before = assess(probe(page(), plan_page, directory), True, file_checks={})
    assert before["grade"] == "D" and any("browser-based check" in need for need in before["needs"])
    after = assess(probe(page(), plan_page, directory), True, file_checks={},
                   rendered=rendered(shown(is_floor_plan=False, **LOOKED)))
    assert after["grade"] == "D"
    assert not any("browser-based check" in need for need in after["needs"])
    assert after["floor_plan_form"] is None
    assert any(e["what"].startswith("not a floor plan") for e in after["grade_evidence"])


# --- what the first real browser pass taught (2026-11-30) ---------------------

def test_a_parked_domain_seen_in_the_browser_is_a_dead_address_not_a_site():
    """The HTML was an empty shell and the host name matched the mall: only the browser showed the parking page."""
    parked = shown("home", site_state="parked", is_floor_plan=False,
                   screenshot_note="Screenshot looked at on 2026-11-30: a domain-parking page.", screenshot_note_by="reviewer")
    result = assess(shell_probe(), True, file_checks={}, rendered=rendered(parked))
    assert result["grade"] == "?"
    assert result["website"] is None
    assert result["website_status"] == "no working official website reached"
    assert "dead, parked or points elsewhere" in result["grade_basis"]
    assert result["needs"] == ["find the current official website, or confirm closure"]


def test_a_parked_domain_overrides_even_a_grade_the_html_had_settled():
    directory = page("directory", store_links=80, floor_label_mentions=90)
    parked = shown("home", site_state="parked", **LOOKED)
    result = assess(probe(page(), directory), True, file_checks={}, rendered=rendered(parked))
    assert result["grade"] == "?" and result["directory"] is None


def test_a_store_list_recognised_by_eye_counts_when_links_cannot_be_counted():
    logo_grid = shown("directory", store_links=0, is_floor_plan=False, is_directory=True, **LOOKED)
    result = assess(shell_probe(), True, file_checks={}, rendered=rendered(shown("home", is_floor_plan=False, **LOOKED), logo_grid))
    assert result["grade"] == "D"
    assert "recognised as a store list" in result["directory"]["seen"]


def test_an_inconclusive_look_never_becomes_nothing_published():
    """The plan did not load, or sits behind a link nobody opened: that is not 'no plan'."""
    unsure = shown("floorplan", is_floor_plan=None, inconclusive=True, **LOOKED)
    result = assess(shell_probe(), True, file_checks={}, rendered=rendered(shown("home", is_floor_plan=False, **LOOKED), unsure))
    assert result["grade"] == "?"
    assert any("in a browser again" in need for need in result["needs"])
    assert any(e["what"].startswith("inconclusive") for e in result["grade_evidence"])


def test_a_map_plugin_loaded_on_every_page_is_not_a_published_plan():
    """Seen on a real site: the plugin's script on the home, store and about pages, and no plan page at all."""
    plugin = ["Mapplic (interactive SVG map plugin)"]
    pages = [page("home", vendors=plugin), page("directory", vendors=plugin, store_links=6), page("contact", vendors=plugin)]
    result = assess(probe(*pages), True, file_checks={})
    assert result["grade"] != "B"
    assert result["interactive_map_platform"] is None
    # On a floor-plan page the same plugin does count.
    with_plan_page = assess(probe(page("home", vendors=plugin), page("floorplan", vendors=plugin)), True, file_checks={})
    assert with_plan_page["grade"] == "B"


def test_a_hosted_indoor_map_service_counts_wherever_its_signature_is():
    result = assess(probe(page("home", vendors=["Mallframe (interactive mall map platform)"])), True, file_checks={})
    assert result["grade"] == "B"


def test_a_site_that_may_not_be_the_malls_own_settles_nothing():
    directory = page("directory", store_links=80, floor_label_mentions=90)
    other = shown("floorplan", is_floor_plan=False, site_state="doubtful", **LOOKED)
    result = assess(probe(page(), directory), True, file_checks={}, rendered=rendered(other))
    assert result["grade"] == "?"
    assert result["needs"] == ["confirm this is the mall's own website"]
    assert result["directory"] is None


def test_an_inconclusive_look_is_reported_as_a_look_that_settled_nothing():
    unsure = shown("floorplan", is_floor_plan=None, inconclusive=True, **LOOKED)
    result = assess(shell_probe(), True, file_checks={}, rendered=rendered(unsure))
    assert result["grade"] == "?"
    assert "did not show a plan that could be assessed" in result["grade_basis"]
    assert result["needs"] == ["open the floor-plan page in a browser again (the first look settled nothing)"]
