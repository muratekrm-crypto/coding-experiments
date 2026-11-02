import io
import os
import unittest
from contextlib import redirect_stderr
from unittest import mock

from sources import google_scholar as gs

KEY = "SECRET-serpapi-key-123"


def prof(aid, name, cited, email=None, aff="", interests=None):
    p = {"author_id": aid, "name": name, "affiliations": aff,
         "link": f"https://scholar.google.com/citations?hl=en&user={aid}"}
    if cited is not None:
        p["cited_by"] = cited
    if email is not None:
        p["email"] = email
    if interests is not None:
        p["interests"] = interests
    return p


def author_resp(name, h, cites, i10=None, since_h=None, n_articles=20, has_next=False,
                aff="", interests=None, table_as_list=True):
    table = [{"citations": {"all": cites, "since_2021": cites // 2}},
             {"h_index": {"all": h, **({"since_2021": since_h} if since_h is not None else {})}}]
    if i10 is not None:
        table.append({"i10_index": {"all": i10, "since_2021": i10}})
    if not table_as_list:
        table = {k: v for d in table for k, v in d.items()}
    d = {"search_metadata": {"status": "Success"},
         "author": {"name": name, "affiliations": aff, "email": None,
                    "interests": interests},
         "articles": [{"title": f"Paper {i}"} for i in range(n_articles)],
         "cited_by": {"table": table, "graph": [{"year": 2024, "citations": 3}]}}
    if has_next:
        d["serpapi_pagination"] = {"next": "https://serpapi.com/search.json?start=100"}
    return d


class FakeSerpApi:
    """Engine/sorgu/sayfa belirtecine göre yanıt veren sahte http_get_json."""

    def __init__(self, profile_pages, authors, account=None, author_extra=None):
        self.profile_pages = profile_pages      # {(query, token): response}
        self.authors = authors                  # {author_id: response}
        self.author_extra = author_extra or {}  # {(author_id, start): response}
        self.account = account if account is not None else {
            "plan_searches_left": 5000, "total_searches_left": 5000,
            "account_rate_limit_per_hour": 1000}
        self.calls = []

    def __call__(self, url, params=None, headers=None, **kw):
        params = dict(params or {})
        self.calls.append((url, params))
        assert params.get("api_key") == KEY
        if url == gs.SERPAPI_ACCOUNT_URL:
            if isinstance(self.account, Exception):
                raise self.account
            return self.account
        assert url == gs.SERPAPI_URL
        if params["engine"] == gs.ENGINE_PROFILES:
            key = (params["mauthors"], params.get("after_author"))
            if key not in self.profile_pages:
                raise AssertionError(f"beklenmeyen profil isteği {key}")
            return self.profile_pages[key]
        if params["engine"] == gs.ENGINE_AUTHOR:
            aid, start = params["author_id"], params.get("start")
            if start:
                return self.author_extra[(aid, start)]
            return self.authors[aid]
        raise AssertionError(params)

    def engine_calls(self, engine):
        return [p for u, p in self.calls if p.get("engine") == engine]


def page(profiles, next_token=None, via_url=False):
    d = {"search_metadata": {"status": "Success"}, "profiles": profiles}
    if next_token:
        d["pagination"] = ({"next": "https://serpapi.com/search.json?engine=google_scholar_"
                                    f"profiles&mauthors=edu.tr&after_author={next_token}"}
                           if via_url else
                           {"next_page_token": next_token,
                            "next": f"https://serpapi.com/search.json?after_author={next_token}"})
    return d


def run(fake, env=None, **kw):
    e = {"SERPAPI_API_KEY": KEY}
    e.update(env or {})
    buf = io.StringIO()
    with mock.patch.dict(os.environ, e, clear=True), \
            mock.patch.object(gs, "http_get_json", side_effect=fake), redirect_stderr(buf):
        rows = gs.fetch(**kw)
    return rows, buf.getvalue()


class HelperTests(unittest.TestCase):
    def test_email_domain(self):
        self.assertEqual(gs.email_domain("Verified email at ceng.metu.edu.tr - Homepage"),
                         "ceng.metu.edu.tr")
        self.assertEqual(gs.email_domain("Verified email at itu.edu.tr"), "itu.edu.tr")
        self.assertEqual(gs.email_domain(None), "")
        self.assertEqual(gs.email_domain("No verified email"), "")

    def test_turkey_reason(self):
        self.assertEqual(gs.turkey_reason("Verified email at gmail.com", "Ege Üniversitesi",
                                          "edu.tr"), "kurum_metni")
        self.assertEqual(gs.turkey_reason("Verified email at hacettepe.edu.tr", "", "edu.tr"),
                         "eposta_tr")
        self.assertEqual(gs.turkey_reason("Verified email at sabanciuniv.edu",
                                          "Sabanci University", "sabanciuniv.edu"),
                         "eposta_sorgu")
        self.assertIsNone(gs.turkey_reason("Verified email at sabanciuniv.edu",
                                           "Sabanci University", "edu.tr"))
        self.assertEqual(gs.turkey_reason(None, "Professor, İZMİR Institute of Technology",
                                          "edu.tr"), "kurum_metni")
        self.assertIsNone(gs.turkey_reason("Verified email at mit.edu",
                                           "Vanderbilt; Museum of Turkeys inc", "edu.tr"))
        self.assertIsNone(gs.turkey_reason(None, None, "edu.tr"))

    def test_table_parsing_and_since(self):
        t = gs.parse_cited_table({"table": [{"h_index": {"all": 31, "since_2020": 22}},
                                            {"Citations": {"all": "4,321"}}]})
        self.assertEqual(gs.split_all_since(t["h_index"]), (31, 22, 2020))
        self.assertEqual(gs.split_all_since(t["citations"]), (4321, None, None))
        t2 = gs.parse_cited_table({"table": {"h-index": {"all": 5, "since 2019": 4}}})
        self.assertEqual(gs.split_all_since(t2["h_index"]), (5, 4, 2019))
        self.assertEqual(gs.parse_cited_table(None), {})
        self.assertEqual(gs.split_all_since(None), (None, None, None))


class FetchTests(unittest.TestCase):
    def make_fake(self, **kw):
        pages = {
            ("edu.tr", None): page([
                prof("AAA", "Ayşe Yılmaz", 9000, "Verified email at metu.edu.tr",
                     "Professor, Middle East Technical University",
                     [{"title": "Machine Learning"}, {"title": "Optimization"}]),
                prof("MIT1", "John Doe", 5000, "Verified email at mit.edu", "MIT"),
                prof("BBB", "Burak Kaya", 3000, None, "Ankara University", None),
                prof("LOW", "Kısa Atıf", 50, "Verified email at itu.edu.tr", "ITU"),
            ], next_token="tok2"),
            ("edu.tr", "tok2"): page([
                prof("CCC", "Cem Demir", 400, "Verified email at boun.edu.tr", None,
                     [{"title": None}, {"title": "Physics"}]),
                prof("HLOW", "Hande Az", 300, "Verified email at ege.edu.tr", "Ege Univ"),
                prof("NULLC", "Atıfsız", None, "Verified email at ege.edu.tr", "Ege"),
            ]),
            ("sabanciuniv.edu", None): page([
                prof("AAA", "Ayşe Yılmaz", 9000, "Verified email at metu.edu.tr", ""),
                prof("SAB", "Selin Ak", 2500, "Verified email at sabanciuniv.edu",
                     "Sabanci University"),
            ], next_token="s2", via_url=True),
            ("sabanciuniv.edu", "s2"): {"error": "Google hasn't returned any results for "
                                                 "this query."},
        }
        authors = {
            "AAA": author_resp("Ayşe Yılmaz", 45, 9100, i10=120, since_h=30, n_articles=100,
                               has_next=True, aff="METU",
                               interests=[{"title": "Machine Learning"}]),
            "BBB": author_resp("Burak Kaya", 25, 3050, i10=None, n_articles=37,
                               interests=None, table_as_list=False),
            "CCC": author_resp("Cem Demir", 10, 410, i10=10, since_h=8, n_articles=15,
                               aff=None, interests=None),
            "HLOW": author_resp("Hande Az", 8, 300, i10=6),
            "SAB": author_resp("Selin Ak", 20, 2500, i10=40, n_articles=0),
        }
        authors["SAB"]["articles"] = None
        return FakeSerpApi(pages, authors, **kw)

    def test_full_run(self):
        fake = self.make_fake()
        rows, logs = run(fake, env={"SCHOLAR_QUERIES": " sabanciuniv.edu , edu.tr ,"})
        ids = [r["kaynak_id"] for r in rows]
        self.assertEqual(sorted(ids), ["AAA", "BBB", "CCC", "SAB"])
        self.assertEqual(len(ids), len(set(ids)))
        by = {r["kaynak_id"]: r for r in rows}

        a = by["AAA"]
        self.assertEqual((a["h_indeks"], a["atif"], a["i10_indeks"]), (45, 9100, 120))
        self.assertEqual((a["h_indeks_son5yil"], a["son5yil_baslangic"]), (30, 2021))
        self.assertEqual(a["atif_son5yil"], 4550)
        self.assertEqual(a["yayin"], 0)          # 100+ makale, sayım kapalı -> bilinmiyor
        self.assertEqual(a["yayin_en_az"], 100)
        self.assertEqual(a["kurum"], "METU")
        self.assertEqual(a["alan"], "Machine Learning")
        self.assertEqual(a["profil_url"], "https://scholar.google.com/citations?user=AAA")
        self.assertEqual(a["turkiye_baglantisi"], "eposta_tr")

        b = by["BBB"]
        self.assertEqual((b["h_indeks"], b["yayin"], b["i10_indeks"]), (25, 37, ""))
        self.assertEqual(b["turkiye_baglantisi"], "kurum_metni")
        self.assertEqual(b["kurum"], "Ankara University")
        self.assertEqual(b["alan"], "")

        c = by["CCC"]
        self.assertEqual((c["h_indeks"], c["yayin"], c["kurum"], c["alan"]),
                         (10, 15, "", "Physics"))

        s = by["SAB"]
        self.assertEqual((s["yayin"], s["turkiye_baglantisi"], s["sorgu"]),
                         (0, "eposta_sorgu", "sabanciuniv.edu"))

        for r in rows:
            for k in ("isim", "h_indeks", "atif", "yayin", "kurum", "alan", "kaynak_id",
                      "profil_url"):
                self.assertIn(k, r)
            self.assertIsInstance(r["h_indeks"], int)
            self.assertIsInstance(r["atif"], int)
            self.assertIsInstance(r["yayin"], int)
            self.assertIsInstance(r["kurum"], str)

        # Budama: LOW (50 < 100) ve NULLC (cited_by yok) için yazar çağrısı yok;
        # MIT1 Türkiye dışı; AAA tekrar sorguda ikinci kez çağrılmaz.
        called = [p["author_id"] for p in fake.engine_calls(gs.ENGINE_AUTHOR)]
        self.assertEqual(sorted(called), ["AAA", "BBB", "CCC", "HLOW", "SAB"])
        for p in fake.engine_calls(gs.ENGINE_AUTHOR):
            self.assertEqual(p["num"], 100)
        self.assertIn("5 yazar çağrısı yapılacak", logs)
        self.assertIn("1 Türkiye dışı", logs)
        self.assertNotIn(KEY, logs)
        # sorgu listesi tekilleşti: edu.tr bir kez
        q = [p["mauthors"] for p in fake.engine_calls(gs.ENGINE_PROFILES)]
        self.assertEqual(q, ["edu.tr", "edu.tr", "sabanciuniv.edu", "sabanciuniv.edu"])

    def test_log_before_author_calls(self):
        fake = self.make_fake()
        order = []
        orig_log = gs.log

        def spy_log(msg):
            if "yazar çağrısı yapılacak" in msg:
                order.append(("log", len(fake.engine_calls(gs.ENGINE_AUTHOR))))
            orig_log(msg)
        with mock.patch.object(gs, "log", side_effect=spy_log):
            run(fake)
        self.assertEqual(order, [("log", 0)])

    def test_min_h_changes_threshold(self):
        fake = self.make_fake()
        rows, _ = run(fake, min_h=40)  # eşik 1600 atıf
        self.assertEqual([r["kaynak_id"] for r in rows], ["AAA"])
        called = sorted(p["author_id"] for p in fake.engine_calls(gs.ENGINE_AUTHOR))
        self.assertEqual(called, ["AAA", "BBB"])

    def test_limit(self):
        fake = self.make_fake()
        rows, logs = run(fake, limit=2)
        self.assertEqual(len(fake.engine_calls(gs.ENGINE_AUTHOR)), 2)
        self.assertEqual(len(fake.engine_calls(gs.ENGINE_PROFILES)), 1)
        self.assertEqual(sorted(r["kaynak_id"] for r in rows), ["AAA", "BBB"])
        self.assertIn("limit=2", logs)

    def test_count_articles(self):
        fake = self.make_fake(author_extra={
            ("AAA", 100): {"articles": [{}] * 100,
                           "serpapi_pagination": {"next": "x?start=200"}},
            ("AAA", 200): {"articles": [{}] * 7, "serpapi_pagination": {}},
        })
        rows, _ = run(fake, env={"SCHOLAR_COUNT_ARTICLES": "1"})
        a = {r["kaynak_id"]: r for r in rows}["AAA"]
        self.assertEqual(a["yayin"], 207)

    def test_early_stop_when_page_all_below_threshold(self):
        pages = {
            ("edu.tr", None): page([prof("X1", "X", 500, "Verified email at a.edu.tr")],
                                   next_token="p2"),
            ("edu.tr", "p2"): page([prof("X2", "Y", 90, "Verified email at a.edu.tr"),
                                    prof("X3", "Z", 80, "Verified email at a.edu.tr")],
                                   next_token="p3"),
            # p3 istenirse AssertionError
        }
        fake = FakeSerpApi(pages, {"X1": author_resp("X", 12, 500)})
        rows, logs = run(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["X1"])
        self.assertEqual(len(fake.engine_calls(gs.ENGINE_PROFILES)), 2)
        self.assertIn("erken durdurma", logs)

    def test_unsorted_results_disable_early_stop(self):
        pages = {
            ("edu.tr", None): page([prof("X2", "Y", 90, "Verified email at a.edu.tr"),
                                    prof("X1", "X", 500, "Verified email at a.edu.tr")],
                                   next_token="p2"),
            ("edu.tr", "p2"): page([prof("X3", "Z", 80, "Verified email at a.edu.tr")],
                                   next_token="p3"),
            ("edu.tr", "p3"): page([prof("X4", "W", 700, "Verified email at b.edu.tr")]),
        }
        fake = FakeSerpApi(pages, {"X1": author_resp("X", 12, 500),
                                   "X4": author_resp("W", 15, 700)})
        rows, logs = run(fake)
        self.assertEqual(sorted(r["kaynak_id"] for r in rows), ["X1", "X4"])
        self.assertIn("erken durdurma kapatıldı", logs)

    def test_no_early_stop_env(self):
        pages = {
            ("edu.tr", None): page([prof("X2", "Y", 90, "Verified email at a.edu.tr")],
                                   next_token="p2"),
            ("edu.tr", "p2"): page([]),
        }
        fake = FakeSerpApi(pages, {})
        rows, _ = run(fake, env={"SCHOLAR_NO_EARLY_STOP": "1"})
        self.assertEqual(rows, [])
        self.assertEqual(len(fake.engine_calls(gs.ENGINE_PROFILES)), 2)

    def test_max_pages_and_repeated_token(self):
        pages = {("edu.tr", None): page([prof("X1", "X", 500, "Verified email at a.edu.tr")],
                                        next_token="same"),
                 ("edu.tr", "same"): page([prof("X5", "Q", 400, "Verified email at a.edu.tr")],
                                          next_token="same")}
        fake = FakeSerpApi(pages, {"X1": author_resp("X", 12, 500),
                                   "X5": author_resp("Q", 11, 400)})
        rows, logs = run(fake)
        self.assertEqual(len(fake.engine_calls(gs.ENGINE_PROFILES)), 2)
        self.assertIn("tekrarlandı", logs)
        fake2 = FakeSerpApi(pages, {"X1": author_resp("X", 12, 500)})
        rows, logs = run(fake2, env={"SCHOLAR_MAX_PAGES": "1"})
        self.assertEqual(len(fake2.engine_calls(gs.ENGINE_PROFILES)), 1)
        self.assertIn("SCHOLAR_MAX_PAGES", logs)

    def test_missing_h_and_odd_responses(self):
        pages = {("edu.tr", None): {"profiles": [
            {"name": "IdFromLink", "cited_by": "Cited by 1,200",
             "link": "https://scholar.google.com/citations?user=LNK&hl=en",
             "email": "Verified email at x.edu.tr"},
            {"name": "NoId", "cited_by": 5000, "email": "Verified email at x.edu.tr"},
            "garbage", None,
            prof("NOH", "No H", 900, "Verified email at y.edu.tr"),
        ]}}
        authors = {"LNK": author_resp("Link Kişi", 14, 1200),
                   "NOH": {"author": None, "articles": None, "cited_by": None}}
        fake = FakeSerpApi(pages, authors, account=RuntimeError(f"HTTP 401 key={KEY}"))
        rows, logs = run(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["LNK"])
        self.assertIn("h-indeks okunamadı: NOH", logs)
        self.assertIn("1 author_id'siz", logs)
        self.assertNotIn(KEY, logs)

    def test_contract_constants(self):
        self.assertEqual(gs.REQUIRED_ENV, ["SERPAPI_API_KEY"])
        self.assertIn("SCHOLAR_QUERIES", gs.OPTIONAL_ENV)
        self.assertTrue(gs.SOURCE_NAME)
        self.assertEqual(gs.DEFAULT_QUERIES, ["edu.tr"])

    def test_missing_key(self):
        with mock.patch.dict(os.environ, {}, clear=True), \
                mock.patch.object(gs, "http_get_json") as m:
            with self.assertRaises(RuntimeError):
                gs.fetch()
            m.assert_not_called()

    def test_errors_redact_key(self):
        def boom(url, params=None, **kw):
            if url == gs.SERPAPI_ACCOUNT_URL:
                return {}
            raise RuntimeError(f"HTTP 401 {url}?api_key={params['api_key']}\nInvalid key")
        with self.assertRaises(RuntimeError) as cm:
            run(boom)
        self.assertNotIn(KEY, str(cm.exception))
        self.assertIn("***", str(cm.exception))

        fake = FakeSerpApi({("edu.tr", None): {"error": f"Invalid API key {KEY}"}}, {})
        with self.assertRaises(RuntimeError) as cm:
            run(fake)
        self.assertNotIn(KEY, str(cm.exception))

    def test_min_interval_from_account_and_env(self):
        seen = []
        fake = FakeSerpApi({("edu.tr", None): page([])}, {},
                           account={"total_searches_left": 10,
                                    "account_rate_limit_per_hour": 3600})

        def wrapped(url, params=None, **kw):
            seen.append(kw.get("min_interval"))
            return fake(url, params, **kw)
        run(wrapped)
        self.assertEqual(seen[-1], 1.0)  # 3600 / saatlik limit
        seen.clear()
        run(wrapped, env={"SERPAPI_MIN_INTERVAL": "2"})
        self.assertEqual(seen[-1], 2.0)


if __name__ == "__main__":
    unittest.main()
