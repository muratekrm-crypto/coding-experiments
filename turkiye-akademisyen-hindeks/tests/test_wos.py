import io
import json
import math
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

    def __init__(self, search, details, errors=None, strict_limit=True):
        self.search = search      # {(query, page): response | Exception}
        self.details = details    # {rid: response | Exception}
        self.errors = errors or {}
        self.strict_limit = strict_limit
        self.calls = []

    def __call__(self, url, params=None, headers=None, **kw):
        self.calls.append((url, dict(params or {}), dict(headers or {}), kw))
        assert headers == {wos.API_KEY_HEADER: KEY}, headers
        assert KEY not in url and KEY not in str(params)
        if url == SEARCH_URL:
            key = (params[wos.QUERY_PARAM], params[wos.PAGE_PARAM])
            if self.strict_limit:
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
        ], total=9),
        (Q1, 2): page([
            hit("D-4444-2009", "Zeynep Demir", docs=None, cites=None, org=None),  # sayılar yok
            hit("E-5555-2018", "Ali Veli", docs=30, cites=400),           # ayrıntıda h=7 (eşik altı)
            hit("A-1111-2010", "Ayşe Yılmaz", docs=120, cites=4500),      # yinelenen
        ], total=9),
        (Q1, 3): page([
            hit("F-6666-2011", "Can Öztürk", h=4, docs=50, cites=500),    # budanır: h<10
            {"researcherId": ["G-7777-2013", "OLD-1"], "fullName": None,
             "firstName": "Elif", "lastName": "Şahin", "organizations": "Boğaziçi Üniversitesi"},
            hit("K-1010-2019", "Metriksiz Kişi"),                          # ayrıntıda h-indeks yok
        ], total=9),
        (Q2, 1): page([
            hit("D-4444-2009", "Zeynep Demir"),                            # sorgular arası yinelenen
            hit("H-8888-2016", "Burak Aydın", docs=None, cites=None, org=[None, {"name": None}]),
            {"name": "Kimliksiz Kişi"},                                    # rid yok
        ], total=3),
        # total == ilk sayfa uzunluğu == sayfa boyu: toplam bir sayfa sayacı olabilir, bu
        # yüzden modül bir sonraki sayfayı da ister (boş gelir ve durur).
        (Q2, 2): page([], total=3),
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
        "K-1010-2019": {"rid": "K-1010-2019", "name": "Metriksiz Kişi", "metrics": {}},
        # Budananların ayrıntıları (budama denetimi örneği olarak çekilir; hepsi eşik altı)
        "B-2222-2012": {"rid": "B-2222-2012", "metrics": {"hIndex": 6, "timesCited": 900,
                                                          "documentsCount": 8}},
        "C-3333-2015": {"rid": "C-3333-2015", "metrics": {"hIndex": 3, "timesCited": 60,
                                                          "documentsCount": 40}},
        "F-6666-2011": {"rid": "F-6666-2011", "metrics": {"hIndex": 4, "timesCited": 500,
                                                          "documentsCount": 50}},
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

        # Sayfalama: Q1 üç tam sayfa ve toplama (9) ulaşınca durur; Q2'de toplam ilk sayfa
        # uzunluğuna eşit olduğundan güvenilmez, boş ikinci sayfada durur.
        self.assertEqual(fake.search_calls(), [(Q1, 1), (Q1, 2), (Q1, 3), (Q2, 1), (Q2, 2)])
        # Budananlar (B, C, F) yalnızca denetim örneği olarak (eşiğe en yakından uzağa) çekilir;
        # denetim tutarlı olduğu için yeniden denetim yok; yinelenenler için istek yapılmaz.
        self.assertEqual(fake.detail_calls(),
                         ["B-2222-2012", "C-3333-2015", "F-6666-2011",
                          "A-1111-2010", "D-4444-2009", "E-5555-2018", "G-7777-2013",
                          "K-1010-2019", "H-8888-2016"])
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
        self.assertIn("eşik altı 4", self.log)  # E + denetlenen B, C, F
        self.assertIn("H-8888-2016 ayrıntısı alınamadı", self.log)
        self.assertIn("K-1010-2019 için h-indeks bulunamadı", self.log)
        self.assertIn("budama: 3 profil budandı, 3 denetlendi, 0 yeniden denetlendi; "
                      "budanıp eşiği geçen 0", self.log)
        self.assertNotIn("GÜVENİLMEZ", self.log)
        self.assertNotIn("EKSİK", self.log)
        self.assertEqual((a["tr_kurum"], d["tr_kurum"], g["tr_kurum"]), ("evet", "evet", "bilinmiyor"))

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
        self.assertIn("budama denetimi yapılmadı", self.log)

    def test_no_prune_env(self):
        fake = realistic_fake()
        fake.details.update({
            "B-2222-2012": {"rid": "B-2222-2012", "metrics": {"hIndex": 8}},
            "C-3333-2015": {"rid": "C-3333-2015", "metrics": {"hIndex": 3}},
            "F-6666-2011": {"rid": "F-6666-2011", "metrics": {"hIndex": 4}},
        })
        with mock.patch.dict(os.environ, {"WOS_NO_PRUNE": "1"}):
            rows = self.run_fetch(fake)
        self.assertEqual(len(fake.detail_calls()), 9)
        self.assertEqual(len(rows), 3)
        self.assertNotIn("budama denetimi", self.log)

    def test_higher_threshold_pruning(self):
        fake = realistic_fake()
        with mock.patch.object(wos, "PRUNE_AUDIT_SAMPLE", 0):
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

    def test_numeric_garbage_does_not_crash(self):
        for v in (float("nan"), float("inf"), "NaN", "Infinity", "-1", -5, "abc", [], {}):
            self.assertIsNone(wos._to_int_or_none(v), v)
        self.assertEqual(wos._to_int_or_none("1,850"), 1850)
        self.assertEqual(wos._to_int_or_none(12.0), 12)
        self.assertIsNone(wos.find_key({"hIndex": float("nan")}, ["hIndex"]))

    def test_tr_country_lists(self):
        self.assertTrue(wos.is_tr_country(["USA", "TR"]))
        self.assertFalse(wos.is_tr_country(["USA", "Germany"]))
        self.assertIsNone(wos.is_tr_country([None, ""]))

    def test_module_contract(self):
        self.assertEqual(wos.REQUIRED_ENV, ["CLARIVATE_API_KEY"])
        self.assertIsInstance(wos.OPTIONAL_ENV, list)
        self.assertTrue(wos.SOURCE_NAME)
        self.assertIn("DOĞRULANAMAYAN", wos.__doc__)
        self.assertIn("fetch(limit=5)", wos.__doc__)



class ServerSim:
    """Kayıt listesinden sayfa üreten sahte sunucu. Sayfa boyunu ``max_limit`` ile kırpabilir
    (ofset kırpılmış boyla hesaplanır), 'page' parametresini yok sayabilir ve toplamı farklı
    biçimlerde bildirebilir. Sonsuz sayfalamaya karşı arama çağrısı sayısını sınırlar."""

    def __init__(self, records, details, max_limit=None, total_style="metadata",
                 ignore_page=False, max_search_calls=25):
        self.records = records          # {query: [hit, ...]}
        self.details = details          # {rid: response}
        self.max_limit = max_limit
        self.total_style = total_style
        self.ignore_page = ignore_page
        self.max_search_calls = max_search_calls
        self.calls = []

    def __call__(self, url, params=None, headers=None, **kw):
        assert headers == {wos.API_KEY_HEADER: KEY}, headers
        self.calls.append((url, dict(params or {})))
        if url == SEARCH_URL:
            if len(self.search_calls()) > self.max_search_calls:
                raise AssertionError("sonsuz sayfalama")
            recs = self.records.get(params[wos.QUERY_PARAM], [])
            lim = params[wos.LIMIT_PARAM]
            eff = min(lim, self.max_limit) if self.max_limit else lim
            pg = 1 if self.ignore_page else params[wos.PAGE_PARAM]
            chunk = recs[(pg - 1) * eff:pg * eff]
            if self.total_style == "metadata":
                return {"metadata": {"total": len(recs)}, "hits": chunk}
            if self.total_style == "count":   # "count" = bu sayfadaki kayıt sayısı
                return {"count": len(chunk), "hits": chunk}
            return {"hits": chunk}
        if url.startswith(DETAIL_PREFIX):
            rid = url[len(DETAIL_PREFIX):]
            if rid not in self.details:
                raise AssertionError(f"beklenmeyen ayrıntı {rid}")
            r = self.details[rid]
            if isinstance(r, Exception):
                raise r
            return r
        raise AssertionError(url)

    def search_calls(self):
        return [(p[wos.QUERY_PARAM], p[wos.PAGE_PARAM], p[wos.LIMIT_PARAM])
                for u, p in self.calls if u == SEARCH_URL]

    def detail_calls(self):
        return [u[len(DETAIL_PREFIX):] for u, _ in self.calls if u.startswith(DETAIL_PREFIX)]


def people(prefix, n, h=20):
    hits = [{"rid": f"{prefix}-{i}"} for i in range(n)]
    details = {f"{prefix}-{i}": {"rid": f"{prefix}-{i}", "metrics": {"hIndex": h}} for i in range(n)}
    return hits, details


class TestPagination(WosTestBase):
    """Sayfalamanın erken durup h>=10 yazarları sessizce kaybetmemesi."""

    def test_server_clamps_page_size(self):
        # İstenen 3, sunucu en fazla 2 döndürüyor; toplam 5. Eski kod 1. sayfadan sonra
        # (kısa sayfa) duruyordu ve 3 kişi kayboluyordu.
        hits, details = people("R", 5)
        sim = ServerSim({Q1: hits}, details, max_limit=2)
        rows = self.run_fetch(sim)
        self.assertEqual(sorted(r["kaynak_id"] for r in rows), [f"R-{i}" for i in range(5)])
        q1 = [c for c in sim.search_calls() if c[0] == Q1]
        self.assertEqual(q1, [(Q1, 1, 3), (Q1, 2, 2), (Q1, 3, 2)])
        self.assertIn("sayfa boyunu 3 yerine 2", self.log)
        self.assertNotIn("EKSİK", self.log)

    def test_server_clamps_page_size_without_total(self):
        # Toplam yok, sunucu en fazla 2 döndürüyor: kısa ilk sayfa son sayfa sanılmamalı.
        hits, details = people("S", 5)
        sim = ServerSim({Q1: hits}, details, max_limit=2, total_style=None)
        rows = self.run_fetch(sim)
        self.assertEqual(len(rows), 5)
        self.assertEqual([c for c in sim.search_calls() if c[0] == Q1],
                         [(Q1, 1, 3), (Q1, 2, 2), (Q1, 3, 2)])
        self.assertIn("sonraki sayfa da denenecek", self.log)

    def test_probe_page_rejected_is_quiet(self):
        fake = FakeWos({(Q1, 1): {"hits": [hit("O-1")]},
                        (Q1, 2): RuntimeError("HTTP 400 url\npage out of range"),
                        (Q2, 1): {"hits": []}},
                       {"O-1": {"metrics": {"hIndex": 11}}}, strict_limit=False)
        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["O-1"])
        self.assertIn("deneme sayfası 2 reddedildi", self.log)
        self.assertNotIn("EKSİK", self.log)

    def test_short_page_midway_with_known_total_continues(self):
        fake = FakeWos({
            (Q1, 1): page([hit("M-1"), hit("M-2"), hit("M-3")], 9),
            (Q1, 2): page([hit("M-4"), hit("M-5")], 9),            # kısa ama toplam 9
            (Q1, 3): page([hit("M-6"), hit("M-7"), hit("M-8")], 9),
            (Q1, 4): page([], 9),
            (Q2, 1): page([], 0),
        }, {f"M-{i}": {"metrics": {"hIndex": 11}} for i in range(1, 9)})
        rows = self.run_fetch(fake)
        self.assertEqual(len(rows), 8)
        self.assertEqual(fake.search_calls(), [(Q1, 1), (Q1, 2), (Q1, 3), (Q1, 4), (Q2, 1)])
        self.assertIn("EKSİK", self.log)          # 8/9: eksik kalan açıkça raporlanır
        self.assertIn("alınan 8/9", self.log)

    def test_total_that_is_really_a_page_count_is_not_trusted(self):
        # Üst düzey "count" sayfadaki kayıt sayısı; eski kod bunu toplam sanıp 1. sayfada
        # duruyordu (7 kişiden 3'ü).
        hits, details = people("C", 7)
        sim = ServerSim({Q1: hits}, details, total_style="count")
        rows = self.run_fetch(sim)
        self.assertEqual(len(rows), 7)
        self.assertIn("toplam yok sayılıp", self.log)

    def test_page_param_ignored_does_not_loop_forever(self):
        hits, details = people("P", 3)
        sim = ServerSim({Q1: hits, Q2: hits}, details, total_style=None, ignore_page=True)
        rows = self.run_fetch(sim)
        self.assertEqual(len(rows), 3)
        self.assertEqual([c[:2] for c in sim.search_calls()], [(Q1, 1), (Q1, 2), (Q2, 1), (Q2, 2)])
        self.assertIn("öncekilerle aynı", self.log)
        self.assertIn("EKSİK", self.log)

    def test_hits_under_unknown_key_are_found(self):
        fake = FakeWos({(Q1, 1): {"metadata": {"total": 1}, "researcherProfiles": [{"rid": "U-1"}]},
                        (Q2, 1): page([], 0)},
                       {"U-1": {"metrics": {"hIndex": 12}}})
        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["U-1"])
        self.assertIn("researcherProfiles", self.log)

    def test_hits_under_unknown_key_inside_wrapper(self):
        fake = FakeWos({(Q1, 1): {"data": {"total": 1, "researcherProfiles": [{"rid": "U-2"}]}},
                        (Q2, 1): {"data": {"total": 0, "researcherProfiles": []}}},
                       {"U-2": {"metrics": {"hIndex": 12}}})
        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["U-2"])
        self.assertIn("sorgu 'CountryRegion~Turkiye': toplam 1 profil", self.log)
        self.assertIn("ilk sayfada sonuç ayrıştırılmadı (yanıt anahtarları=['data'])", self.log)

    def test_unparseable_hits_with_positive_total_raises(self):
        fake = FakeWos({(Q1, 1): {"metadata": {"total": 5}, "weird": {"x": 1}}}, {})
        with self.assertRaises(RuntimeError) as cm:
            self.run_fetch(fake)
        self.assertIn("ayrıştırılamadı", str(cm.exception))

    def test_rid_list_in_different_order_is_one_person(self):
        fake = FakeWos({(Q1, 1): page([{"rid": ["A-1", "B-2"]}], 1),
                        (Q2, 1): page([{"rid": ["B-2", "A-1"]}], 1)},
                       {"A-1": {"rid": "A-1", "metrics": {"hIndex": 20}}})
        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["A-1"])
        self.assertEqual(fake.detail_calls(), ["A-1"])

    def test_merged_profiles_in_detail_are_deduplicated(self):
        # İki ayrı arama kimliği ayrıntıda aynı profile (rid X-1) çıkıyor.
        fake = FakeWos({(Q1, 1): page([hit("X-1"), hit("X-OLD")], 2), (Q2, 1): page([], 0)},
                       {"X-1": {"rid": "X-1", "metrics": {"hIndex": 20}},
                        "X-OLD": {"rid": "X-1", "metrics": {"hIndex": 20}}})
        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["X-1"])
        self.assertIn("yinelenen 1", self.log)


class TestPruningSafety(WosTestBase):
    """Budama yalnızca kesin olduğunda ve denetlenerek yapılmalı."""

    def test_nested_paper_counts_never_prune(self):
        # Eski kod derin aramayla bir yayının timesCited=5 değerini yazarın toplamı sanıp
        # h=30 olan kişiyi budayıp kaybediyordu.
        fake = FakeWos({(Q1, 1): page([{"rid": "N-1",
                                        "topPaper": {"timesCited": 5, "documentsCount": 1,
                                                     "hIndex": 2}}], 1),
                        (Q2, 1): page([], 0)},
                       {"N-1": {"rid": "N-1", "metrics": {"hIndex": 30, "timesCited": 5000}}})
        rows = self.run_fetch(fake)
        self.assertEqual([(r["kaynak_id"], r["h_indeks"], r["atif"]) for r in rows],
                         [("N-1", 30, 5000)])
        self.assertIn("h<10 0, yayın<10 0, atıf<100 0", self.log)

    def test_hit_metrics_container_still_prunes(self):
        h = {"rid": "Z", "metrics": {"allTime": {"documentsCount": 3}, "last5Years": {"hIndex": 50}}}
        self.assertEqual(wos.hit_metrics(h), (None, None, 3))
        self.assertEqual(wos.hit_metrics({"rid": "Z", "topPaper": {"timesCited": 1}}),
                         (None, None, None))

    def test_audit_detects_placeholder_zero_counts_and_rechecks_all(self):
        # Arama dizini sayıları 0 (doldurulmamış) gösteriyor: eski kod herkesi budayıp boş
        # liste döndürüyordu.
        hits = [{"rid": f"Z-{i}", "documentsCount": 0, "timesCited": 0} for i in range(4)]
        details = {f"Z-{i}": {"rid": f"Z-{i}", "metrics": {"hIndex": 25 + i, "documentsCount": 80,
                                                           "timesCited": 3000}} for i in range(4)}
        sim = ServerSim({Q1: hits}, details)
        with mock.patch.object(wos, "PRUNE_AUDIT_SAMPLE", 1):
            rows = self.run_fetch(sim)
        self.assertEqual(sorted(r["kaynak_id"] for r in rows), [f"Z-{i}" for i in range(4)])
        self.assertIn("GÜVENİLMEZ", self.log)
        self.assertIn("budanan 3 profil yeniden denetleniyor", self.log)
        self.assertIn("4 profil budandı, 1 denetlendi, 3 yeniden denetlendi; budanıp eşiği geçen 4",
                      self.log)

    def test_drift_rechecks_only_profiles_that_could_reach_threshold(self):
        # Aday X1: arama atıf 1000, ayrıntı 1500 -> atıf sapma oranı 1.5.
        # P1: atıf 80*1.5=120 >= 100 -> yeniden denetlenir (ve h=10 çıkar).
        # P2: atıf 50*1.5=75 < 100 -> budama hâlâ kesin, ayrıntı istenmez.
        # P3: yayın 5 (yayın sapması yok) -> budama hâlâ kesin.
        hits = [{"rid": "X1", "documentsCount": 100, "timesCited": 1000},
                {"rid": "P1", "documentsCount": 50, "timesCited": 80},
                {"rid": "P2", "documentsCount": 50, "timesCited": 50},
                {"rid": "P3", "documentsCount": 5, "timesCited": 80}]
        details = {"X1": {"metrics": {"hIndex": 20, "timesCited": 1500, "documentsCount": 100}},
                   "P1": {"metrics": {"hIndex": 10, "timesCited": 120, "documentsCount": 50}}}
        sim = ServerSim({Q1: hits}, details)
        with mock.patch.object(wos, "PRUNE_AUDIT_SAMPLE", 0):
            rows = self.run_fetch(sim)
        self.assertEqual(sim.detail_calls(), ["X1", "P1"])
        self.assertEqual(sorted(r["kaynak_id"] for r in rows), ["P1", "X1"])
        self.assertIn("budanan 1 profil yeniden denetleniyor", self.log)
        self.assertIn("'atif': '1.50'", self.log)

    def test_audit_zero_vs_positive_detail_rechecks_zero_valued(self):
        # Denetlenen Z-0 eşik altı ama aramada 0 görünen sayıları ayrıntıda > 0: sonsuz sapma,
        # aynı alanda budanan Z-1 yeniden denetlenir ve h=12 çıkar.
        hits = [{"rid": "Z-0", "documentsCount": 0, "timesCited": 0},
                {"rid": "Z-1", "documentsCount": 0, "timesCited": 0}]
        details = {"Z-0": {"metrics": {"hIndex": 5, "documentsCount": 40, "timesCited": 90}},
                   "Z-1": {"metrics": {"hIndex": 12, "documentsCount": 60, "timesCited": 400}}}
        sim = ServerSim({Q1: hits}, details)
        with mock.patch.object(wos, "PRUNE_AUDIT_SAMPLE", 1):
            rows = self.run_fetch(sim)
        self.assertEqual(sim.detail_calls(), ["Z-0", "Z-1"])
        self.assertEqual([r["kaynak_id"] for r in rows], ["Z-1"])
        self.assertIn("sonsuz", self.log)

    def test_no_prune_env_is_case_insensitive(self):
        fake = realistic_fake()
        fake.details.update({"E-5555-2018": {"rid": "E-5555-2018", "metrics": {"hIndex": 7}}})
        with mock.patch.dict(os.environ, {"WOS_NO_PRUNE": "TRUE"}):
            self.run_fetch(fake)
        self.assertIn("budama kapalı", self.log)
        self.assertEqual(len(fake.detail_calls()), 9)


class TestFailurePolicy(WosTestBase):
    """Geçici/kota hataları eksik listeyi tam gibi döndürmemeli; tekil bozuk yanıt çökertmemeli."""

    def test_5xx_on_first_page_raises_instead_of_skipping_query(self):
        fake = FakeWos({(Q1, 1): RuntimeError("İstek 6 denemede başarısız: url\nHTTP 503: down"),
                        (Q2, 1): page([hit("A-1")], 1)}, {"A-1": {"metrics": {"hIndex": 12}}})
        with self.assertRaises(RuntimeError) as cm:
            self.run_fetch(fake)
        self.assertIn("503", str(cm.exception))
        self.assertEqual(fake.search_calls(), [(Q1, 1)])

    def test_5xx_on_later_page_raises(self):
        fake = FakeWos({(Q1, 1): page([hit("A-1"), hit("A-2"), hit("A-3")], 100),
                        (Q1, 2): RuntimeError("İstek 6 denemede başarısız: url\nHTTP 502: bad gw")},
                       {})
        with self.assertRaises(RuntimeError) as cm:
            self.run_fetch(fake)
        self.assertIn("alınan 3/100", str(cm.exception))

    def test_quota_429_on_detail_raises(self):
        fake = FakeWos({(Q1, 1): page([hit("A-1"), hit("A-2")], 2), (Q2, 1): page([], 0)},
                       {"A-1": {"metrics": {"hIndex": 12}},
                        "A-2": RuntimeError("İstek 6 denemede başarısız: url\nHTTP 429: quota")})
        with self.assertRaises(RuntimeError) as cm:
            self.run_fetch(fake)
        self.assertIn("kota", str(cm.exception))
        self.assertIn("EKSİK", str(cm.exception))

    def test_consecutive_detail_failures_abort(self):
        hits = [hit(f"F-{i}") for i in range(3)]
        fake = FakeWos({(Q1, 1): page(hits, 5),
                        (Q1, 2): page([hit("F-3"), hit("F-4")], 5), (Q2, 1): page([], 0)},
                       {f"F-{i}": RuntimeError("HTTP 404 url\nnot found") for i in range(5)})
        with mock.patch.object(wos, "MAX_CONSECUTIVE_FAILURES", 3):
            with self.assertRaises(RuntimeError) as cm:
                self.run_fetch(fake)
        self.assertIn("art arda 3", str(cm.exception))
        self.assertEqual(fake.detail_calls(), ["F-0", "F-1", "F-2"])

    def test_non_json_detail_is_logged_not_fatal(self):
        fake = FakeWos({(Q1, 1): page([hit("J-1"), hit("J-2")], 2), (Q2, 1): page([], 0)},
                       {"J-1": json.JSONDecodeError("Expecting value", "<html>", 0),
                        "J-2": {"metrics": {"hIndex": 15}}})
        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["J-2"])
        self.assertIn("J-1 ayrıntısı alınamadı", self.log)
        self.assertIn("1 profilin ayrıntısı alınamadı", self.log)

    def test_base_url_fallback_to_v1_on_404(self):
        alt = wos.BASE_URL_FALLBACKS[0]
        calls = []

        def fake(url, params=None, headers=None, **kw):
            calls.append(url)
            if url == SEARCH_URL:
                raise RuntimeError(f"HTTP 404 {url}\nnot found")
            if url == alt + wos.SEARCH_PATH:
                return page([hit("V-1")], 1) if params[wos.QUERY_PARAM] == Q1 else page([], 0)
            if url == alt + "/researchers/V-1":
                return {"metrics": {"hIndex": 14}}
            raise AssertionError(url)

        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["V-1"])
        self.assertEqual(calls, [SEARCH_URL, alt + wos.SEARCH_PATH, alt + wos.SEARCH_PATH,
                                 alt + "/researchers/V-1"])
        self.assertIn("taban adres olarak", self.log)

    def test_404_query_on_both_bases_reverts_to_main_base(self):
        # Q1 her iki adreste 404 (ör. "sonuç yok" 404'ü): Q1 atlanır, Q2 ana adreste çalışır.
        alt = wos.BASE_URL_FALLBACKS[0]
        calls = []

        def fake(url, params=None, headers=None, **kw):
            calls.append(url)
            if params and params.get(wos.QUERY_PARAM) == Q1:
                raise RuntimeError(f"HTTP 404 {url}\nno results")
            if url == SEARCH_URL:
                return page([hit("W-1")], 1)
            if url == DETAIL_PREFIX + "W-1":
                return {"metrics": {"hIndex": 14}}
            raise AssertionError(url)

        rows = self.run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["W-1"])
        self.assertEqual(calls, [SEARCH_URL, alt + wos.SEARCH_PATH, SEARCH_URL, DETAIL_PREFIX + "W-1"])
        self.assertIn("reddedildi", self.log)


class TestRowDetails(WosTestBase):
    def test_detail_as_singleton_list_and_api_profile_url(self):
        fake = FakeWos({(Q1, 1): page([hit("L-1"), hit("L-2")], 2), (Q2, 1): page([], 0)},
                       {"L-1": [{"rid": "L-1", "metrics": {"hIndex": 13},
                                 "profileUrl": "https://www.webofscience.com/wos/author/record/987654"}],
                        "L-2": {"rid": "L-2", "metrics": {"hIndex": 11},
                                "url": "https://example.org/not-wos"}})
        rows = {r["kaynak_id"]: r for r in self.run_fetch(fake)}
        self.assertEqual(rows["L-1"]["h_indeks"], 13)
        self.assertEqual(rows["L-1"]["profil_url"],
                         "https://www.webofscience.com/wos/author/record/987654")
        self.assertEqual(rows["L-2"]["profil_url"],
                         "https://www.webofscience.com/wos/author/record/L-2")

    def test_tr_kurum_flag_and_warning(self):
        fake = FakeWos({(Q1, 1): page([hit("T-1"), hit("T-2")], 2), (Q2, 1): page([], 0)},
                       {"T-1": {"rid": "T-1", "metrics": {"hIndex": 13},
                                "organizations": [{"name": "MIT", "country": "USA"},
                                                  {"name": "ETH", "countryCode": "CH"}]},
                        "T-2": {"rid": "T-2", "metrics": {"hIndex": 12}, "country": ["TR"],
                                "organizations": [{"name": "Uni X"}]}})
        rows = {r["kaynak_id"]: r for r in self.run_fetch(fake)}
        self.assertEqual(rows["T-1"]["tr_kurum"], "hayır")
        self.assertEqual(rows["T-2"]["tr_kurum"], "evet")
        self.assertIn("1 satırda profildeki kurumların hiçbiri Türkiye'de", self.log)


if __name__ == "__main__":
    unittest.main()
