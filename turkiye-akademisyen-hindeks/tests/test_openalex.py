import io
import os
import unittest
from contextlib import redirect_stderr
from unittest import mock

from sources import openalex


def author(aid, name, h, cites=None, works=None, insts=None, topics=None, i10=None):
    return {
        "id": f"https://openalex.org/{aid}",
        "orcid": f"https://orcid.org/0000-0000-0000-{aid[-4:]}",
        "display_name": name,
        "works_count": works,
        "cited_by_count": cites,
        "summary_stats": {"2yr_mean_citedness": 1.5, "h_index": h, "i10_index": i10},
        "last_known_institutions": insts,
        "topics": topics,
    }


ODTU = {"id": "https://openalex.org/I4210", "display_name": "Middle East Technical University",
        "country_code": "TR", "type": "education"}
MIT = {"id": "https://openalex.org/I63966007", "display_name": "MIT",
       "country_code": "US", "type": "education"}
BOUN = {"id": "https://openalex.org/I4405", "display_name": "Boğaziçi University",
        "country_code": "TR", "type": "education"}

TOPIC_CS = {"id": "https://openalex.org/T1", "display_name": "Deep Learning", "count": 40,
            "subfield": {"display_name": "Artificial Intelligence"},
            "field": {"display_name": "Computer Science"}}
TOPIC_MED = {"id": "https://openalex.org/T2", "display_name": "Cardiology", "count": 90,
             "subfield": {"display_name": "Cardiology and Cardiovascular Medicine"},
             "field": {"display_name": "Medicine"}}

PAGE1 = {
    "meta": {"count": 5, "db_response_time_ms": 30, "page": None, "per_page": 200,
             "next_cursor": "CURSOR2"},
    "results": [
        author("A5000000001", "Ayşe Yılmaz", 45, 12000, 300, [ODTU, MIT], [TOPIC_CS, TOPIC_MED], 150),
        # null alanlar
        author("A5000000002", "Mehmet Kaya", 12, None, None, None, None, None),
        # eşik altı (sunucu filtresine rağmen gelirse istemcide elenmeli)
        author("A5000000003", "Can Demir", 9, 400, 30, [BOUN], [TOPIC_CS], 8),
    ],
    "group_by": [],
}
PAGE2 = {
    "meta": {"count": 5, "per_page": 200, "next_cursor": "CURSOR3"},
    "results": [
        # yinelenen kayıt
        author("A5000000001", "Ayşe Yılmaz", 45, 12000, 300, [ODTU], [TOPIC_CS], 150),
        {"id": "https://openalex.org/A5000000004", "display_name": "Zeynep Ak",
         "works_count": 50, "cited_by_count": 900, "summary_stats": None,
         "last_known_institution": BOUN, "topics": []},
        author("A5000000005", "Ali Veli", 20, 3000, 80, [BOUN, ODTU, BOUN], [TOPIC_CS], 40),
    ],
}
PAGE3 = {"meta": {"count": 5, "per_page": 200, "next_cursor": None}, "results": []}


class FakeAPI:
    def __init__(self, pages, reject_h_filter=False):
        self.pages = pages
        self.reject_h_filter = reject_h_filter
        self.calls = []

    def __call__(self, url, params=None, headers=None, **kw):
        self.calls.append((url, dict(params or {}), kw))
        if self.reject_h_filter and "summary_stats.h_index" in params["filter"]:
            raise RuntimeError(f"HTTP 400 {url}?api_key={os.environ.get('OPENALEX_API_KEY', '')}\n"
                               '{"error":"Invalid query parameters error."}')
        return self.pages[params["cursor"]]


PAGES = {"*": PAGE1, "CURSOR2": PAGE2, "CURSOR3": PAGE3}


class OpenAlexTest(unittest.TestCase):
    def run_fetch(self, fake, env=None, **kw):
        env = env or {}
        with mock.patch.dict(os.environ, env, clear=False), \
                mock.patch.object(openalex, "http_get_json", side_effect=fake), \
                redirect_stderr(io.StringIO()) as err:
            for k in ("OPENALEX_API_KEY", "OPENALEX_MAILTO"):
                if k not in env:
                    os.environ.pop(k, None)
            rows = openalex.fetch(**kw)
        return rows, err.getvalue()

    def test_contract_constants(self):
        self.assertEqual(openalex.SOURCE_NAME, "OpenAlex")
        self.assertEqual(openalex.REQUIRED_ENV, [])
        self.assertIn("OPENALEX_API_KEY", openalex.OPTIONAL_ENV)
        self.assertTrue(openalex.__doc__)

    def test_pagination_filter_dedup_nulls(self):
        fake = FakeAPI(PAGES)
        rows, _ = self.run_fetch(fake, min_h=10)
        ids = [r["kaynak_id"] for r in rows]
        self.assertEqual(ids, ["A5000000001", "A5000000002", "A5000000005"])
        self.assertEqual(len(fake.calls), 3)
        self.assertEqual([c[1]["cursor"] for c in fake.calls], ["*", "CURSOR2", "CURSOR3"])

        p = fake.calls[0][1]
        self.assertEqual(p["filter"],
                         "last_known_institutions.country_code:TR,summary_stats.h_index:>9")
        self.assertEqual(p["per_page"], 200)
        for f in ("id", "display_name", "summary_stats", "last_known_institutions", "topics"):
            self.assertIn(f, p["select"].split(","))
        self.assertNotIn("api_key", p)
        self.assertNotIn("mailto", p)
        self.assertEqual(fake.calls[0][0], "https://api.openalex.org/authors")
        self.assertGreater(fake.calls[0][2].get("min_interval", 0), 0)

        a = rows[0]
        self.assertEqual(a["isim"], "Ayşe Yılmaz")
        self.assertEqual(a["h_indeks"], 45)
        self.assertEqual(a["i10_indeks"], 150)
        self.assertEqual(a["atif"], 12000)
        self.assertEqual(a["yayin"], 300)
        self.assertEqual(a["kurum"], "Middle East Technical University")  # yalnız TR
        self.assertEqual(a["alan"], "Medicine")  # en çok yayınlı topic (count=90)
        self.assertEqual(a["alt_alan"], "Cardiology and Cardiovascular Medicine")
        self.assertEqual(a["profil_url"], "https://openalex.org/A5000000001")

        m = rows[1]
        self.assertEqual((m["atif"], m["yayin"], m["i10_indeks"]), (0, 0, 0))
        self.assertEqual((m["kurum"], m["alan"]), ("", ""))
        self.assertIsInstance(m["h_indeks"], int)

        self.assertEqual(rows[2]["kurum"], "Boğaziçi University; Middle East Technical University")
        for r in rows:
            for k in ("isim", "h_indeks", "atif", "yayin", "kurum", "alan", "kaynak_id", "profil_url"):
                self.assertIn(k, r)

    def test_env_params_and_key_not_logged(self):
        fake = FakeAPI(PAGES)
        rows, err = self.run_fetch(fake, env={"OPENALEX_API_KEY": "SECRETKEY123",
                                              "OPENALEX_MAILTO": "x@example.org"})
        p = fake.calls[0][1]
        self.assertEqual(p["api_key"], "SECRETKEY123")
        self.assertEqual(p["mailto"], "x@example.org")
        self.assertNotIn("SECRETKEY123", err)

    def test_limit(self):
        fake = FakeAPI(PAGES)
        rows, _ = self.run_fetch(fake, min_h=10, limit=2)
        self.assertEqual(len(fake.calls), 1)
        self.assertEqual(fake.calls[0][1]["per_page"], 2)
        self.assertEqual([r["kaynak_id"] for r in rows], ["A5000000001", "A5000000002"])

    def test_min_h_param(self):
        fake = FakeAPI(PAGES)
        rows, _ = self.run_fetch(fake, min_h=20)
        self.assertIn("summary_stats.h_index:>19", fake.calls[0][1]["filter"])
        self.assertEqual([r["kaynak_id"] for r in rows], ["A5000000001", "A5000000005"])

    def test_fallback_to_exact_pruning(self):
        fake = FakeAPI(PAGES, reject_h_filter=True)
        rows, err = self.run_fetch(fake, env={"OPENALEX_API_KEY": "SECRETKEY123"}, min_h=10)
        self.assertEqual(fake.calls[1][1]["filter"],
                         "last_known_institutions.country_code:TR,works_count:>9,cited_by_count:>99")
        self.assertEqual([r["kaynak_id"] for r in rows], ["A5000000001", "A5000000002", "A5000000005"])
        self.assertNotIn("SECRETKEY123", err)
        self.assertIn("kesin budama", err)

    def test_other_errors_raise_redacted(self):
        def boom(url, params=None, **kw):
            raise RuntimeError(f"HTTP 403 {url}?api_key={params.get('api_key')}")
        with mock.patch.dict(os.environ, {"OPENALEX_API_KEY": "SECRETKEY123"}), \
                mock.patch.object(openalex, "http_get_json", side_effect=boom), \
                redirect_stderr(io.StringIO()):
            # h filtresi reddi gibi görünür -> geri dönüş denenir, o da başarısız olur
            with self.assertRaises(RuntimeError) as cm:
                openalex.fetch()
        self.assertNotIn("SECRETKEY123", str(cm.exception))

    def test_no_infinite_loop_on_repeated_cursor(self):
        loop = {"*": {"meta": {"next_cursor": "*"},
                      "results": [author("A1", "X", 11, 200, 20, [ODTU], [TOPIC_CS])]}}
        fake = FakeAPI(loop)
        rows, _ = self.run_fetch(fake)
        self.assertEqual(len(fake.calls), 1)
        self.assertEqual(len(rows), 1)


if __name__ == "__main__":
    unittest.main()
