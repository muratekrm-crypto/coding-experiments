"""Small pieces of the website survey that decide what a failure is called.

The wording matters: "the site did not answer" sends someone to try from
another network, "its certificate does not validate" sends them to a browser,
and neither may ever become a grade E ("nothing published").
"""

import requests

from avm_pipeline.fetch import describe_failure
from avm_pipeline.registry.grade import assess
from avm_pipeline.registry.probe import _failure_reason, _toggle_www, _with_scheme_variants


def failed(*attempts):
    return {"mall_id": "x", "probed_at": "2026-11-30T00:00:00Z", "website": None,
            "attempts": list(attempts), "pages": [], "plan_files": []}


def test_variants_try_the_listed_address_first_then_scheme_then_www():
    variants = _with_scheme_variants([{"url": "http://www.ornek-avm.test/", "host": "ornek-avm.test", "source": "AYD #1"}])
    assert [v["url"] for v in variants] == [
        "http://www.ornek-avm.test/",
        "https://www.ornek-avm.test/",
        "http://ornek-avm.test/",
        "https://ornek-avm.test/",
    ]
    assert variants[0]["source"] == "AYD #1"
    assert "www" in variants[2]["source"]


def test_variants_are_not_repeated_across_candidates():
    variants = _with_scheme_variants([
        {"url": "https://ornek-avm.test/", "host": "ornek-avm.test", "source": "OSM"},
        {"url": "http://www.ornek-avm.test", "host": "ornek-avm.test", "source": "AYD"},
    ])
    urls = [v["url"].rstrip("/") for v in variants]
    assert len(urls) == len(set(urls)) == 4


def test_toggle_www_keeps_the_path_and_leaves_ports_alone():
    assert _toggle_www("https://ornek-avm.test/tr/magazalar") == "https://www.ornek-avm.test/tr/magazalar"
    assert _toggle_www("https://www.ornek-avm.test/") == "https://ornek-avm.test/"
    assert _toggle_www("https://ornek-avm.test:8443/") is None


def test_certificate_failures_are_named_for_what_they_are():
    mismatch = requests.exceptions.SSLError(
        "HTTPSConnectionPool(host='x'): Max retries exceeded (Caused by SSLError(SSLCertVerificationError(1, "
        "\"[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: Hostname mismatch, certificate is not valid for 'x'\")))"
    )
    self_signed = requests.exceptions.SSLError("[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: self-signed certificate (_ssl.c:1035)")
    chain = requests.exceptions.SSLError("certificate verify failed: unable to get local issuer certificate")
    assert describe_failure(mismatch) == "certificate does not validate: the certificate is not valid for this host name"
    assert describe_failure(self_signed) == "certificate does not validate: the certificate is self-signed"
    assert "chain is incomplete" in describe_failure(chain)
    # Anything else keeps its plain class name.
    assert describe_failure(requests.exceptions.ConnectTimeout("timed out")) == "ConnectTimeout"
    assert describe_failure(requests.exceptions.SSLError("EOF occurred in violation of protocol")) == "SSLError"


def test_failure_reason_keeps_the_certificate_finding():
    text = "SSLError (certificate does not validate: the certificate is self-signed): https://x.test/"
    assert _failure_reason(text) == "TLS certificate does not validate: the certificate is self-signed"
    assert _failure_reason("ConnectionError: https://x.test/") == "connection reset by the host"
    assert _failure_reason("SomethingNew: https://x.test/") == "request failed"


def test_a_site_with_a_broken_certificate_is_not_assessed_and_goes_to_a_person():
    reason = "TLS certificate does not validate: the certificate is not valid for this host name"
    result = assess(failed({"url": "https://x.test/", "outcome": "unreachable", "reason": reason}), True, file_checks={})
    assert result["grade"] == "?"
    assert "certificate does not validate" in result["grade_basis"]
    assert result["needs"] == ["manual check in a browser"]
    assert reason in result["website_attempts"][0]


def test_a_site_that_simply_does_not_answer_keeps_its_own_wording():
    result = assess(failed({"url": "https://x.test/", "outcome": "unreachable", "reason": "connection reset by the host"}),
                    True, file_checks={})
    assert result["grade"] == "?"
    assert "did not answer" in result["grade_basis"]
    assert result["needs"] == ["re-check from a network in Türkiye"]


def test_lookup_failures_are_named_for_what_they_are():
    gone = requests.exceptions.ConnectionError(
        "HTTPConnectionPool(host='x.test', port=80): Max retries exceeded (Caused by NameResolutionError("
        "\"Failed to resolve 'x.test' ([Errno -2] Name or service not known)\"))"
    )
    flaky = requests.exceptions.ConnectionError(
        "Failed to resolve 'x.test' ([Errno -3] Temporary failure in name resolution)"
    )
    refused = requests.exceptions.ConnectionError("[Errno 111] Connection refused")
    assert describe_failure(gone) == "host name does not resolve"
    assert describe_failure(flaky) == "name lookup failed"   # proves nothing about the domain
    assert describe_failure(refused) == "connection refused"
    assert _failure_reason("ConnectionError (host name does not resolve): http://x.test/") == "the host name does not resolve"
    assert "name servers did not answer" in _failure_reason("ConnectionError (name lookup failed): http://x.test/")
    assert _failure_reason("ConnectionError (connection refused): http://x.test/") == "connection refused by the host"


def test_an_address_with_no_dns_record_is_dead_not_unreachable():
    """NXDOMAIN from a public resolver: gone for everybody, so "try from Türkiye" would be the wrong advice."""
    probe_result = failed(
        {"url": "http://www.x.test/", "outcome": "unreachable", "reason": "the host name does not resolve"},
        {"url": "https://www.x.test/", "outcome": "unreachable", "reason": "host did not accept a connection"},
        {"url": "https://x.test/", "outcome": "unreachable", "reason": "host did not accept a connection"},
    )
    probe_result["dns"] = {"www.x.test": "NXDOMAIN", "x.test": "NXDOMAIN"}
    result = assess(probe_result, True, file_checks={})
    assert result["grade"] == "?"
    assert "dead, parked or points elsewhere" in result["grade_basis"]
    assert result["needs"] == ["find the current official website, or confirm closure"]


def test_a_failed_lookup_or_a_reset_is_not_proof_that_the_address_is_dead():
    for dns in ({"www.x.test": "SERVFAIL"}, {"www.x.test": "lookup failed"}, {"www.x.test": "NOERROR"}, {}):
        probe_result = failed(
            {"url": "http://www.x.test/", "outcome": "unreachable", "reason": "connection reset by the host"},
            {"url": "https://www.x.test/", "outcome": "unreachable", "reason": "host did not accept a connection"},
        )
        probe_result["dns"] = dns
        result = assess(probe_result, True, file_checks={})
        assert "did not answer" in result["grade_basis"], dns
        assert result["needs"] == ["re-check from a network in Türkiye"]


def test_one_live_host_among_dead_ones_keeps_the_mall_out_of_the_dead_group():
    probe_result = failed(
        {"url": "https://old.x.test/", "outcome": "unreachable", "reason": "x"},
        {"url": "https://new.x.test/", "outcome": "unreachable", "reason": "connection reset by the host"},
    )
    probe_result["dns"] = {"old.x.test": "NXDOMAIN", "new.x.test": "NOERROR"}
    assert "did not answer" in assess(probe_result, True, file_checks={})["grade_basis"]


def test_a_probe_with_no_attempt_at_all_is_not_called_dead():
    assert "did not answer" in assess(failed(), True, file_checks={})["grade_basis"]


# --- anti-bot challenges and revisits that read less -------------------------

from avm_pipeline.registry.probe import is_challenge_page, keep_earlier, read_less_than_before  # noqa: E402

CHALLENGE = """<!DOCTYPE html><html lang="tr"><head><title>Bir dakika lütfen…</title></head>
<body><div class="main-wrapper"><noscript>Enable JavaScript and cookies to continue</noscript></div>
<script src="/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1"></script></body></html>"""

REAL_PAGE = "<html><head><title>Örnek AVM</title></head><body>" + "<p>Mağazalar, kat planı ve etkinlikler.</p>" * 80 + "</body></html>"


def test_a_challenge_page_is_recognised_in_turkish_and_english():
    assert is_challenge_page(CHALLENGE)
    assert is_challenge_page(CHALLENGE.replace("Bir dakika lütfen…", "Just a moment..."))
    assert not is_challenge_page(REAL_PAGE)
    # A long, real page that happens to contain the phrase is not a challenge.
    assert not is_challenge_page(REAL_PAGE.replace("<body>", "<body><p>Just a moment: yeni mağaza açılıyor.</p>"))


def test_a_challenged_site_goes_to_a_person_and_is_never_graded_e():
    result = assess(failed({"url": "https://x.test/", "outcome": "bot_challenge", "status": 403}), True, file_checks={})
    assert result["grade"] == "?"
    assert "does not admit automated clients" in result["grade_basis"]
    assert "does not try to pass" in result["website_attempts"][0]


def visit(day, website="https://x.test/", pages=("https://x.test/", "https://x.test/magazalar"), **extra):
    return {"mall_id": "x", "probed_at": f"{day}T10:00:00Z", "website": website, "attempts": [],
            "pages": [{"url": u} for u in pages] if website else [], "plan_files": [], **extra}


def test_a_revisit_that_read_everything_replaces_the_earlier_one():
    assert read_less_than_before(visit("2026-11-30"), visit("2026-11-17")) is None
    assert read_less_than_before(visit("2026-11-30"), None) is None


def test_a_revisit_that_read_less_is_recorded_beside_the_earlier_one():
    earlier = visit("2026-11-17")
    silent = visit("2026-11-30", website=None)
    challenged = visit("2026-11-30", website=None, challenge=True)
    partial = visit("2026-11-30", pages=("https://x.test/",), fetch_errors=["https://x.test/magazalar"])
    assert read_less_than_before(silent, earlier) == "did not answer"
    assert "challenge" in read_less_than_before(challenged, earlier)
    assert read_less_than_before(partial, earlier).startswith("1 page(s)")
    kept = keep_earlier(partial, earlier, read_less_than_before(partial, earlier))
    assert kept["probed_at"] == "2026-11-17T10:00:00Z"      # the observation keeps its own date
    assert kept["recheck"]["probed_at"] == "2026-11-30T10:00:00Z"
    assert len(kept["pages"]) == 2
    # A page that fails today but was never read before is not a loss.
    new_failure = visit("2026-11-30", fetch_errors=["https://x.test/yeni-sayfa (HTTP 500)"])
    assert read_less_than_before(new_failure, earlier) is None


from avm_pipeline.registry.probe import classify_link  # noqa: E402


def test_a_store_list_under_a_folder_is_a_directory_not_one_store():
    assert classify_link("https://x.test/magazalar/ornek-magaza", "Örnek Mağaza")[0] == "store_detail"
    assert classify_link("https://x.test/magazalar", "Mağazalar")[0] == "directory"
    # The list page itself, one folder down — it used to be taken for a single store's page.
    assert classify_link("https://x.test/kategori/magazalar", "MAĞAZALAR")[0] == "directory"
    assert classify_link("https://x.test/tr/markalar/", "Markalar")[0] == "directory"
    assert classify_link("https://x.test/kategori/kat-planlari", "Kat Planları")[0] == "floorplan"
