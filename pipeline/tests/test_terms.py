"""The terms-of-use reader: finding the pages and pulling out the relevant sentences.

No network: the HTML below is written for the test and belongs to no real site.
"""

from __future__ import annotations

from avm_pipeline.registry.terms import extract_clauses, find_terms_links, page_text, summarise

HOME = """
<html><body>
<nav><a href="/magazalar">Mağazalar</a> <a href="/kat-plani">Kat Planı</a></nav>
<footer>
  <a href="/kullanim-kosullari">Kullanım Koşulları</a>
  <a href="/kvkk-aydinlatma-metni">KVKK Aydınlatma Metni</a>
  <a href="/gizlilik-politikasi">Gizlilik Politikası</a>
  <a href="/files/yasal-uyari.pdf">Yasal Uyarı (PDF)</a>
  <a href="https://www.example-social.test/demo">Sosyal</a>
  <a href="/en/terms-and-conditions">Terms &amp; Conditions</a>
  <a href="mailto:info@demo.test">İletişim</a>
</footer>
<p>© 2026 Demo AVM. Tüm hakları saklıdır.</p>
</body></html>
"""

TERMS = """
<html><body><header>Menü</header>
<h1>Kullanım Koşulları</h1>
<p>Bu sitede yer alan tüm görseller, kat planları ve metinler Demo Yönetim A.Ş.'nin yazılı izni olmaksızın kopyalanamaz, çoğaltılamaz ve yeniden yayımlanamaz.</p>
<p>Siteye otomatik sistemler, robotlar veya veri kazıma yazılımları ile erişilmesi yasaktır.</p>
<p>Ziyaret saatleri hafta içi 10:00 ile 22:00 arasındadır ve resmî tatillerde değişebilir.</p>
<script>var x = "kopyalanamaz";</script>
</body></html>
"""

NEUTRAL = """
<html><body><h1>Gizlilik Politikası</h1>
<p>Kişisel verileriniz 6698 sayılı Kanun kapsamında işlenmektedir ve üçüncü kişilerle paylaşılmaz.</p>
</body></html>
"""


def test_finds_terms_links_on_the_same_site_and_ranks_terms_first():
    links = find_terms_links(HOME, "https://www.demo.test/")
    urls = [link["url"] for link in links]
    assert urls[0] in ("https://www.demo.test/kullanim-kosullari", "https://www.demo.test/en/terms-and-conditions")
    assert {link["kind"] for link in links[:2]} == {"terms"}
    assert "https://www.demo.test/kvkk-aydinlatma-metni" in urls
    assert "https://www.demo.test/gizlilik-politikasi" in urls


def test_ignores_other_sites_files_and_ordinary_pages():
    urls = [link["url"] for link in find_terms_links(HOME, "https://www.demo.test/")]
    assert not any("example-social" in u for u in urls)
    assert not any(u.endswith(".pdf") for u in urls)
    assert not any("magazalar" in u or "kat-plani" in u for u in urls)
    assert not any(u.startswith("mailto:") for u in urls)


def test_extracts_the_sentences_about_reuse_and_automated_access_as_written():
    clauses = extract_clauses(page_text(TERMS))
    assert len(clauses["reuse"]) == 1
    assert clauses["reuse"][0].startswith("Bu sitede yer alan tüm görseller, kat planları")
    assert "kopyalanamaz" in clauses["reuse"][0]  # quoted with its Turkish letters intact
    assert len(clauses["automated_access"]) == 1
    assert "robotlar" in clauses["automated_access"][0]
    # A sentence about opening hours is not a clause of any kind.
    assert not any("Ziyaret saatleri" in q for qs in clauses.values() for q in qs)
    # Script content is never read as page text.
    assert not any("var x" in q for qs in clauses.values() for q in qs)


def test_summary_flags_follow_the_quoted_sentences():
    pages = [{"kind": "terms", "clauses": extract_clauses(page_text(TERMS))}]
    summary = summarise(pages)
    assert summary["terms_page_found"] is True
    assert summary["mentions_automated_access"] is True
    assert summary["forbids_automated_access"] is True
    assert summary["restricts_copying_or_reuse"] is True


def test_a_page_that_says_nothing_is_not_read_as_permission():
    pages = [{"kind": "privacy", "clauses": extract_clauses(page_text(NEUTRAL))}]
    summary = summarise(pages)
    assert summary["terms_page_found"] is False
    assert summary["mentions_automated_access"] is False
    # None, not False: "the pages do not say" is different from "allowed".
    assert summary["forbids_automated_access"] is None
    assert summary["restricts_copying_or_reuse"] is None


def test_nothing_read_means_nothing_known():
    summary = summarise([])
    assert summary["terms_page_found"] is False
    assert summary["forbids_automated_access"] is None
    assert summary["restricts_copying_or_reuse"] is None
    assert summary["mentions_automated_access"] is None


def test_long_sentences_are_shortened_with_an_ellipsis():
    long_sentence = "Bu içerik izinsiz kopyalanamaz " + ("ve çoğaltılamaz " * 40) + "."
    clauses = extract_clauses(long_sentence)
    assert clauses["reuse"] and len(clauses["reuse"][0]) <= 320
    assert clauses["reuse"][0].endswith("…")


# --- lessons from the first real run (2026-11-30) ----------------------------

from avm_pipeline.registry.terms import _analyse, link_kind  # noqa: E402


def test_a_privacy_notice_under_a_legal_folder_is_not_terms_of_use():
    assert link_kind("Personal Data Protection", "/legal/kvkk") == "privacy"
    assert link_kind("Privacy Notice", "/legal/privacy") == "privacy"
    assert link_kind("Cookie Notice", "/legal/cookies") == "privacy"
    assert link_kind("Data Subject Application Form", "/legal/data-subject") == "privacy"
    assert link_kind("Çerez Aydınlatma Metni", "/privacy-policy/") == "privacy"
    # A page that is only called "legal" may well be terms: worth reading.
    assert link_kind("Legal", "/legal") == "terms"
    assert link_kind("Kullanım Koşulları", "/sayfa/12") == "terms"
    assert link_kind("Telif Hakları", "/sayfa/13") == "copyright"
    assert link_kind("Mağazalar", "/magazalar") is None


def test_kvkk_sentences_about_automated_processing_are_not_about_crawlers():
    kvkk = ("İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle kişinin kendisi "
            "aleyhine bir sonucun ortaya çıkmasına itiraz etme hakkına sahipsiniz.")
    english = "Your personal data is processed by our Company through fully or partially automated means."
    cookies = "Birçok tarayıcı, çerezleri otomatik olarak kabul etse de siz kabul etmek zorunda değilsiniz."
    for sentence in (kvkk, english, cookies):
        assert extract_clauses(sentence, kind="privacy")["automated_access"] == []
        assert extract_clauses(sentence, kind="terms")["automated_access"] == []


def test_privacy_boilerplate_is_not_a_restriction_on_reusing_content():
    misuse = ("Şirket, kişisel verilerinizi Veri Sahibi’nin güvenliğini sağlamak, hileli ya da izinsiz kullanımları "
              "tespit etmek ve operasyonel değerlendirme yapmak amacıyla işleyebilir.")
    consent = "Kişisel verileriniz yazılı onayınız olmadan üçüncü kişilerle paylaşılmayacaktır, bundan emin olabilirsiniz."
    for sentence in (misuse, consent):
        assert extract_clauses(sentence, kind="privacy")["reuse"] == []
    pages = [{"kind": "privacy", "clauses": extract_clauses(misuse + " " + consent, kind="privacy")}]
    assert summarise(pages)["restricts_copying_or_reuse"] is None


def test_the_same_words_about_site_content_do_count():
    content = "Bu internet sitesindeki görseller ve kat planları yazılı izin olmadan kullanılamaz; tüm hakları saklıdır."
    clauses = extract_clauses(content, kind="privacy")
    assert len(clauses["reuse"]) == 1
    assert summarise([{"kind": "privacy", "clauses": clauses}])["restricts_copying_or_reuse"] is True


def test_an_all_rights_reserved_line_is_recorded_without_being_called_a_restriction_clause():
    home = "<html><body><p>Mağazalar ve etkinlikler</p><footer>© 2026 Örnek AVM Tüm Hakları Saklıdır. Örnek Yönetim A.Ş.</footer></body></html>"
    result = _analyse("x", "https://x.test/", home, [])
    assert result["summary"]["all_rights_reserved_notice"] is True
    assert result["summary"]["terms_page_found"] is False
    assert result["summary"]["forbids_automated_access"] is None
    assert result["pages"] == []


def test_an_empty_or_not_found_page_is_not_counted_as_read():
    meta = {"url": "https://x.test/404", "requested_url": "https://x.test/gizlilik", "kind": "privacy",
            "link_text": "Gizlilik Politikası", "sha256": "0" * 64}
    result = _analyse("x", "https://x.test/", "<html><body></body></html>", [(meta, "<html><body><h1>Sayfa bulunamadı</h1></body></html>")])
    assert result["pages"] == []
    assert result["unreadable"] == ["https://x.test/gizlilik (empty or not-found page)"]


def test_a_link_back_to_the_same_page_is_not_a_terms_page():
    html = '<html><body><a href="/">Çerez politikamızı okuyun</a><a href="#">Gizlilik</a></body></html>'
    assert find_terms_links(html, "https://www.demo.test/") == []


def test_rights_reserved_in_graphics_and_non_commercial_use_are_caught():
    """Wording of the one real terms page found on 2026-11-30."""
    text = ("Örnek Yönetim tarafından hazırlanan grafiklerin her hakkı saklıdır. "
            "Bu sitede yazılan yazıların bazı şartları yerine getirmeniz halinde, ticari olmayan amaçlarla kullanımı özgürdür. "
            "Yazı içeriklerinin hiçbiri isteğe göre değiştirilemez.")
    clauses = extract_clauses(text, kind="terms")
    assert len(clauses["reuse"]) == 3
    summary = summarise([{"kind": "terms", "clauses": clauses}])
    assert summary["terms_page_found"] is True
    assert summary["restricts_copying_or_reuse"] is True
    assert summary["all_rights_reserved_notice"] is True
