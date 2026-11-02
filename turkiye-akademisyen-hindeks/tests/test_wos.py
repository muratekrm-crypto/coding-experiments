import io
import os
import unittest
from contextlib import redirect_stderr
from unittest import mock

from common import filter_and_rank
from sources import wos

KEY = "SECRET-clarivate-key-xyz"
SEARCH_URL = wos.BASE_URL + wos.SEARCH_PATH
DETAIL_PREFIX = wos.BASE_URL + "/researchers/"


def hit(rid, name=None, docs=None, cites=None, h=None, org=None, rid_key="rid"):
    d = {rid_key: rid}
    if name is not None:
        d["name"] = name
    if docs is not None:
        d["documentsCount"] = docs
    if cites is not None:
        d["timesCited"] = cites
    if h is not None:
        d["hIndex"] = h
    d["organizations"] = org
    return d


def page(hits, total):
    return {"metadata": {"total": total, "page": 1, "limit": wos.PAGE_SIZE}, "hits": hits}


class FakeWos:
    """URL/sorgu/sayfa'ya göre yanıt veren sahte http_get_json."""

    def __init__(self, search, details, errors=None):
        self.search = search      # {(query, page): response | Exception}
        self.details = details    # {rid: response | Exception}
        self.errors = errors or {}
        self.calls = []

    def __call__(self, url, params=None, headers=None, **kw):
        self.calls.append((url, dict(params or {}), dict(headers or {}), kw))
        assert headers == {wos.API_KEY_HEADER: KEY}, headers
        assert KEY not in url and KEY not in str(params)
        if url == SEARCH_URL:
            key = (params[wos.QUERY_PARAM], params[wos.PAGE_PARAM])
            assert params[wos.LIMIT_PARAM] == wos.PAGE_SIZE
            if key not in self.search:
                raise AssertionError(f"beklenmeyen arama {key}")
            r = self.search[key]
        elif url.startswith(DETAIL_PREFIX):
            rid = url[len(DETAIL_PREFIX):]
            if rid not in self.details:
                raise AssertionError(f"beklenmeyen ayrıntı {rid}")
            r = self.details[rid]
        else:
            raise AssertionError(url)
        if isinstance(r, Exception):
            raise r
        return r

    def detail_calls(self):
        return [u[len(DETAIL_PREFIX):] for u, *_ in self.calls if u.startswith(DETAIL_PREFIX)]

    def search_calls(self):
        return [(p[wos.QUERY_PARAM], p[wos.PAGE_PARAM]) for u, p, *_ in self.calls if u == SEARCH_URL]


Q1, Q2 = wos.DEFAULT_QUERIES


def realistic_fake():
    # PAGE_SIZE testte 3'e düşürülür: Q1 -> 2 tam sayfa + 1 kısmi sayfa; Q2 -> 1 sayfa
    search = {
        (Q1, 1): page([
            hit("A-1111-2010", "Ayşe Yılmaz", docs=120, cites=4500,
                org=[{"name": "Orta Doğu Teknik Üniversitesi", "country": "Türkiye"},
                     {"name": "MIT", "country": "USA"}]),
            hit("B-2222-2012", "Mehmet Kaya", docs=8, cites=900),        # budanır: yayın<10
            hit("C-3333-2015", None, docs=40, cites=60),                  # budanır: atıf<100
        ], total=8),
        (Q1, 2): page([
            hit("D-4444-2009", "Zeynep Demir", docs=None, cites=None, org=None),  # sayılar yok
            hit("E-5555-2018", "Ali Veli", docs=30, cites=400),           # ayrıntıda h=7 (eşik altı)
            hit("A-1111-2010", "Ayşe Yılmaz", docs=120, cites=4500),      # yinelenen
        ], total=8),
        (Q1, 3): page([
            hit("F-6666-2011", "Can Öztürk", h=4, docs=50, cites=500),    # budanır: h<10
            {"researcherId": ["G-7777-2013", "OLD-1"], "fullName": None,
             "firstName": "Elif", "lastName": "Şahin", "organizations": "Boğaziçi Üniversitesi"},
        ], total=8),
        (Q2, 1): page([
            hit("D-4444-2009", "Zeynep Demir"),                            # sorgular arası yinelenen
            hit("H-8888-2016", "Burak Aydın", docs=None, cites=None, org=[None, {"name": None}]),
            {"name": "Kimliksiz Kişi"},                                    # rid yok
        ], total=3),
    }
    details = {
        "A-1111-2010": {
            "rid": "A-1111-2010", "name": "Ayşe Yılmaz", "orcid": "0000-0001-2345-6789",
            "organizations": [{"name": "Orta Doğu Teknik Üniversitesi", "country": "Türkiye"},
                              {"name": "MIT", "country": "USA"}],
            "subjectCategories": ["Chemistry, Physical", {"name": "Materials Science"}],
            "metricsAllTime": {"hIndex": 35, "timesCited": 4500, "documentsCount": 120},
            "publications": [{"title": "x", "timesCited": 999999}],
        },
        "D-4444-2009": {
            "data": {
                "researcherId": "D-4444-2009",
                "name": {"firstName": "Zeynep", "lastName": "Demir"},
                "affiliations": [{"organizationName": "Hacettepe Üniversitesi",
                                  "countryRegion": "TURKIYE"}],
                "researchAreas": [{"value": "Oncology"}],
                "metrics": {"last5Years": {"h_index": 9, "sumOfTimesCited": 300},
                            "allTime": {"h_index": "22", "sumOfTimesCited": "1,850",
                                        "numberOfDocuments": 64}},
            }
        },
        "E-5555-2018": {"rid": "E-5555-2018", "name": "Ali Veli",
                        "metrics": {"hIndex": {"value": 7}, "timesCited": 400,
                                    "documentsCount": 30}},
        "G-7777-2013": {"rid": "G-7777-2013", "name": None, "organizations": None,
                        "subjectCategories": None,
                        "metrics": {"hIndex": 10, "timesCited": None, "documentsCount": None},
                        "orcid": None},
        "H-8888-2016": RuntimeError("HTTP 404 https://api.clarivate.com/...\nnot found"),
    }
    return FakeWos(search, details)


class WosTestBase(unittest.TestCase):
    def setUp(self):
        self.env = mock.patch.dict(os.environ, {"CLARIVATE_API_KEY": KEY}, clear=False)
        self.env.start()
        for v in ("WOS_QUERY", "WOS_MIN_INTERVAL", "WOS_NO_PRUNE"):
            os.environ.pop(v, None)
        self.ps = mock.patch.object(wos, "PAGE_SIZE", 3)
        self.ps.start()

    def tearDown(self):
        self.ps.stop()
        self.env.stop()

    def run_fetch(self, fake, **kw):
        err = io.StringIO()
        with mock.patch.object(wos, "http_get_json", fake), redirect_stderr(err):
            rows = wos.fetch(**kw)
        self.log = err.getvalue()
        self.assertNotIn(KEY, self.log)
        return rows


class TestFetch(WosTestBase):
    def test_full_run(self):
        fake = realistic_fake()
        rows = self.run_fetch(fake, min_h=10)
        by_id = {r["kaynak_id"]: r for r in rows}

        # Sayfalama: Q1 üç sayfa, Q2 bir sayfa
        self.assertEqual(fake.search_calls(), [(Q1, 1), (Q1, 2), (Q1, 3), (Q2, 1)])
        # Budananlar (B, C, F) ve yinelenenler için ayrıntı isteği yapılmaz
        self.assertEqual(fake.detail_calls(),
                         ["A-1111-2010", "D-4444-2009", "E-5555-2018", "G-7777-2013", "H-8888-2016"])
        self.assertEqual(set(by_id), {"A-1111-2010", "D-4444-2009", "G-7777-2013"})

        a = by_id["A-1111-2010"]
        self.assertEqual((a["h_indeks"], a["atif"], a["yayin"]), (35, 4500, 120))
        self.assertEqual(a["isim"], "Ayşe Yılmaz")
        self.assertEqual(a["kurum"], "Orta Doğu Teknik Üniversitesi")
        self.assertEqual(a["alan"], "Chemistry, Physical; Materials Science")
        self.assertEqual(a["orcid"], "0000-0001-2345-6789")
        self.assertEqual(a["profil_url"],
                         "https://www.webofscience.com/wos/author/record/A-1111-2010")

        d = by_id["D-4444-2009"]
        self.assertEqual((d["h_indeks"], d["atif"], d["yayin"]), (22, 1850, 64))
        self.assertEqual(d["isim"], "Zeynep Demir")
        self.assertEqual(d["kurum"], "Hacettepe Üniversitesi")
        self.assertEqual(d["alan"], "Oncology")

        g = by_id["G-7777-2013"]  # null alanlar: isim ve kurum arama sonucundan
        self.assertEqual((g["h_indeks"], g["atif"], g["yayin"]), (10, 0, 0))
        self.assertEqual(g["isim"], "Elif Şahin")
        self.assertEqual(g["kurum"], "Boğaziçi Üniversitesi")
        self.assertEqual(g["alan"], "")
        self.assertEqual(g["orcid"], "")

        for r in rows:
            for k in ("isim", "h_indeks", "atif", "yayin", "kurum", "alan", "kaynak_id", "profil_url"):
                self.assertIn(k, r)
            self.assertIsInstance(r["h_indeks"], int)
            self.assertIsInstance(r["atif"], int)
            self.assertIsInstance(r["yayin"], int)

        # Loglar: budama, yinelenen, eşik altı, alınamayan ayrıntı
        self.assertIn("h<10 1, yayın<10 1, atıf<100 1", self.log)
        self.assertIn("yinelenen 2", self.log)
        self.assertIn("kimliksiz 1", self.log)
        self.assertIn("eşik altı 1", self.log)
        self.assertIn("H-8888-2016 ayrıntısı alınamadı", self.log)
        self.assertIn("h-indeks bulunamadı", self.log)

        ranked = filter_and_rank(rows, 10)
        self.assertEqual([r["kaynak_id"] for r in ranked], ["A-1111-2010", "D-4444-2009", "G-7777-2013"])
        self.assertEqual([r["sira"] for r in ranked], [1, 2, 3])

    def test_min_interval_and_header(self):
        fake = realistic_fake()
        with mock.patch.dict(os.environ, {"WOS_MIN_INTERVAL": "0.25"}):
            self.run_fetch(fake)
        self.assertTrue(fake.calls)
        for _, _, headers, kw in fake.calls:
            self.assertEqual(headers, {"X-ApiKey": KEY})
            self.assertEqual(kw.get("min_interval"), 0.25)

    def test_default_interval(self):
        fake = realistic_fake()
        self.run_fetch(fake)
        self.assertEqual(fake.calls[0][3].get("min_interval"), wos.DEFAULT_MIN_INTERVAL)

    def test_limit_caps_candidates_and_pages(self):
        fake = realistic_fake()
        rows = self.run_fetch(fake, limit=2)
        self.assertEqual(fake.search_calls(), [(Q1, 1), (Q1, 2)])
        self.assertEqual(fake.detail_calls(), ["A-1111-2010", "D-4444-2009"])
        self.assertEqual(len(rows), 2)
        self.assertIn("limit=2", self.log)

    def test_no_prune_env(self):
        fake = realistic_fake()
        fake.details.update({
            "B-2222-2012": {"rid": "B-2222-2012", "metrics": {"hIndex": 8}},
            "C-3333-2015": {"rid": "C-3333-2015", "metrics": {"hIndex": 3}},
            "F-6666-2011": {"rid": "F-6666-2011", "metrics": {"hIndex": 4}},
        })
        with mock.patch.dict(os.environ, {"WOS_NO_PRUNE": "1"}):
            rows = self.run_fetch(fake)
        self.assertEqual(len(fake.detail_calls()), 8)
        self.assertEqual(len(rows), 3)

    def test_higher_threshold_pruning(self):
        fake = realistic_fake()
        rows = self.run_fetch(fake, min_h=30)
        # docs=120,cites=4500 -> A geçer (900 atıf eşiği); E (30 yayın, 400 atıf) budanır
        self.assertNotIn("E-5555-2018", fake.detail_calls())
        self.assertEqual([r["kaynak_id"] for r in rows], ["A-1111-2010"])

    def test_query_override_and_separator(self):
        fake = FakeWos({("Organization~ODTU", 1): page([hit("X-1", "X", docs=20, cites=500)], 1),
                        ('CountryRegion~"Turkiye"', 1): page([hit("X-1", "X")], 1)},
                       {"X-1": {"rid": "X-1", "metricsAllTime": {"hIndex": 11}}})
        with mock.patch.dict(os.environ, {"WOS_QUERY": 'Organization~ODTU ;; CountryRegion~"Turkiye"'}):
            rows = self.run_fetch(fake)
        self.assertEqual(fake.search_calls(), [("Organization~ODTU", 1), ('CountryRegion~"Turkiye"', 1)])
        self.assertEqual(fake.detail_calls(), ["X-1"])
        self.assertEqual(rows[0]["h_indeks"], 11)

    def test_alternative_response_shapes(self):
        # sonuç listesi "data" altında, toplam "totalRecords" ile; rid "researcherId"
        fake = FakeWos({(Q1, 1): {"totalRecords": 1, "data": [{"researcherId": "Q/1 2"}]},
                        (Q2, 1): {"researchers": []}},
                       {})
        fake.details["Q%2F1%202"] = {"researcher": {"displayName": "Deniz K.",
                                                    "stats": {"HIndex": 15, "totalTimesCited": 700,
                                                              "publicationsCount": 41}}}
        rows = self.run_fetch(fake)
        self.assertEqual(len(rows), 1)
        r = rows[0]
        self.assertEqual((r["isim"], r["h_indeks"], r["atif"], r["yayin"]), ("Deniz K.", 15, 700, 41))
        self.assertEqual(r["kaynak_id"], "Q/1 2")
        self.assertEqual(r["profil_url"], "https://www.webofscience.com/wos/author/record/Q%2F1%202")
        self.assertIn("toplam 1 profil", self.log)

    def test_empty_and_null_responses(self):
        fake = FakeWos({(Q1, 1): None, (Q2, 1): {"hits": None, "metadata": None}}, {})
        self.assertEqual(self.run_fetch(fake), [])


class TestErrors(WosTestBase):
    def test_missing_key(self):
        os.environ.pop("CLARIVATE_API_KEY")
        with mock.patch.object(wos, "http_get_json") as m:
            with self.assertRaises(RuntimeError) as cm:
                wos.fetch()
        m.assert_not_called()
        self.assertIn("CLARIVATE_API_KEY", str(cm.exception))

    def test_auth_error_raises_and_redacts(self):
        fake = FakeWos({(Q1, 1): RuntimeError(f"HTTP 401 url\nbad key {KEY}")}, {})
        with self.assertRaises(RuntimeError) as cm:
            self.run_fetch(fake)
        self.assertIn("401", str(cm.exception))
        self.assertNotIn(KEY, str(cm.exception))
        self.assertEqual(fake.search_calls(), [(Q1, 1)])

    def test_auth_error_on_detail_raises(self):
        fake = FakeWos({(Q1, 1): page([hit("A-1")], 1), (Q2, 1): page([], 0)},
                       {"A-1": RuntimeError("HTTP 403 url\nforbidden")})
        with self.assertRaises(RuntimeError) as cm:
            self.run_fetch(fake)
        self.assertIn("403", str(cm.exception))

    def test_one_query_rejected_other_ok(self):
        fake = FakeWos({(Q1, 1): RuntimeError("HTTP 400 url\nbad query"),
                        (Q2, 1): page([hit("A-1", "A")], 1)},
                       {"A-1": {"metrics": {"hIndex": 12}}})
        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["A-1"])
        self.assertIn("reddedildi", self.log)

    def test_all_queries_rejected(self):
        fake = FakeWos({(Q1, 1): RuntimeError("HTTP 400 url\nbad"),
                        (Q2, 1): RuntimeError("HTTP 400 url\nbad")}, {})
        with self.assertRaises(RuntimeError) as cm:
            self.run_fetch(fake)
        self.assertIn("tüm sorgular", str(cm.exception))

    def test_later_page_error_is_logged_and_stops_query(self):
        fake = FakeWos({(Q1, 1): page([hit("A-1"), hit("A-2"), hit("A-3")], 100),
                        (Q1, 2): RuntimeError("HTTP 400 url\npage window exceeded"),
                        (Q2, 1): page([], 0)},
                       {f"A-{i}": {"metrics": {"hIndex": 10 + i}} for i in (1, 2, 3)})
        rows = self.run_fetch(fake)
        self.assertEqual(len(rows), 3)
        self.assertIn("ALINAMADI", self.log)
        self.assertIn("3/100", self.log)

    def test_metrics_fallback_endpoint(self):
        fake = FakeWos({(Q1, 1): page([hit("A-1", "A")], 1), (Q2, 1): page([], 0)},
                       {"A-1": {"rid": "A-1", "name": "A"},
                        "A-1/metrics": {"hIndex": 14, "timesCited": 300}})
        with mock.patch.object(wos, "METRICS_PATH_TEMPLATE", "/researchers/{rid}/metrics"):
            rows = self.run_fetch(fake)
        self.assertEqual((rows[0]["h_indeks"], rows[0]["atif"], rows[0]["isim"]), (14, 300, "A"))


class TestHelpers(unittest.TestCase):
    def test_find_key_priority_and_depth(self):
        doc = {"profile": {"stats": {"h_index": 5}}, "hIndex": 9}
        self.assertEqual(wos.find_key(doc, wos.H_INDEX_KEYS), 9)
        self.assertEqual(wos.find_key({"a": {"b": {"H-Index": "12"}}}, ["hIndex"]), 12)
        self.assertIsNone(wos.find_key({"hIndex": None, "x": [1, 2]}, wos.H_INDEX_KEYS))
        self.assertIsNone(wos.find_key({"publications": [{"timesCited": 5}]}, ["timesCited"]))
        self.assertIsNone(wos.find_key({"last5Years": {"hIndex": 5}}, ["hIndex"]))
        self.assertEqual(wos.find_key({"hIndex": {"allTime": 17, "last5": 3}}, ["hIndex"]), 17)
        self.assertEqual(wos.find_key({"x": [{"y": {"documents": 44}}]}, wos.DOCS_KEYS), 44)
        self.assertIsNone(wos.find_key({"documents": [{"title": "a"}]}, wos.DOCS_KEYS))
        self.assertIsNone(wos.find_key({"hIndex": True}, ["hIndex"]))

    def test_metrics_prefer_container(self):
        doc = {"timesCited": 1, "metricsAllTime": {"timesCited": 50, "hIndex": 4}}
        self.assertEqual(wos.extract_metrics(doc), (4, 50, None))

    def test_tr_country(self):
        for v in ("Türkiye", "TURKEY", "Turkiye", "TR", "tur", {"code": "TR"}, "Republic of Türkiye"):
            self.assertTrue(wos.is_tr_country(v), v)
        for v in ("Turkmenistan", "USA", "Germany"):
            self.assertFalse(wos.is_tr_country(v), v)
        self.assertIsNone(wos.is_tr_country(None))
        self.assertIsNone(wos.is_tr_country(""))

    def test_to_row_garbage(self):
        r = wos.to_row(None, None)
        self.assertEqual(r["isim"], "")
        self.assertIsNone(r["h_indeks"])
        self.assertEqual((r["atif"], r["yayin"], r["kaynak_id"], r["profil_url"]), (0, 0, "", ""))

    def test_module_contract(self):
        self.assertEqual(wos.REQUIRED_ENV, ["CLARIVATE_API_KEY"])
        self.assertIsInstance(wos.OPTIONAL_ENV, list)
        self.assertTrue(wos.SOURCE_NAME)
        self.assertIn("DOĞRULANAMAYAN", wos.__doc__)
        self.assertIn("fetch(limit=5)", wos.__doc__)


if __name__ == "__main__":
    unittest.main()
