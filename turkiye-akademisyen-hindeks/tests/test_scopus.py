"""Scopus kaynağı için çevrimdışı testler. http_get_json, Scopus'u taklit eden küçük bir
sahte sunucuyla değiştirilir (sorgu ayrıştırma, sıralama, sayfalama, sonuç tavanı)."""
import io
import os
import re
import unittest
from contextlib import redirect_stderr
from unittest import mock

from sources import scopus

FAKE_KEY = "SECRET-KEY-123"


# --- Sahte Scopus sunucusu ------------------------------------------------------
TOKEN_RE = re.compile(r"[A-Z][A-Z-]*\([^()]*\)|\(|\)|\bAND\b|\bOR\b|\bNOT\b")


class _QueryParser:
    """Scopus öncelikleri: OR > AND > AND NOT."""

    def __init__(self, q):
        self.toks = TOKEN_RE.findall(q)
        self.i = 0

    def peek(self, k=0):
        j = self.i + k
        return self.toks[j] if j < len(self.toks) else None

    def parse(self):
        node = self.andnot()
        assert self.peek() is None, f"çözümlenemeyen: {self.toks[self.i:]}"
        return node

    def andnot(self):
        left = self.and_()
        while self.peek() == "AND" and self.peek(1) == "NOT":
            self.i += 2
            right = self.and_()
            left = ("ANDNOT", left, right)
        return left

    def and_(self):
        left = self.or_()
        while self.peek() == "AND" and self.peek(1) != "NOT":
            self.i += 1
            left = ("AND", left, self.or_())
        return left

    def or_(self):
        left = self.atom()
        while self.peek() == "OR":
            self.i += 1
            left = ("OR", left, self.atom())
        return left

    def atom(self):
        t = self.peek()
        self.i += 1
        if t == "(":
            node = self.andnot()
            assert self.peek() == ")"
            self.i += 1
            return node
        m = re.match(r"([A-Z-]+)\(([^()]*)\)", t or "")
        assert m, f"beklenmeyen belirteç {t}"
        return ("TERM", m.group(1), m.group(2))


def _eval(node, match_term):
    kind = node[0]
    if kind == "TERM":
        return match_term(node[1], node[2])
    a, b = _eval(node[1], match_term), _eval(node[2], match_term)
    return {"AND": a and b, "OR": a or b, "ANDNOT": a and not b}[kind]


class FakeScopus:
    def __init__(self, affiliations, authors, metrics, cap=5000, sort_mode="ok",
                 batch_ok=True, auth_error=False, query_batch_ok=False, transient_batch_failures=0,
                 aliases=None):
        self.affiliations = affiliations  # list of dict(id, name, city, country, docs)
        self.authors = authors            # list of dict(id, surname, given, docs, afids, subj, country)
        self.metrics = metrics            # id -> dict(h, cit, citedby, docs) or None (eksik)
        self.cap = cap
        self.sort_mode = sort_mode        # ok | reject | ignore
        self.batch_ok = batch_ok          # yol biçiminde virgüllü çoklu kimlik
        self.query_batch_ok = query_batch_ok  # /content/author?author_id=a,b biçimi
        self.transient_batch_failures = transient_batch_failures  # ilk N toplu yol isteği geçici hata
        self.aliases = aliases or {}      # eski kimlik -> birleştirildiği yeni kimlik
        self.auth_error = auth_error
        self.calls = []

    # -- yardımcılar
    def _page(self, items, params, to_entry):
        start, count = int(params["start"]), int(params["count"])
        if start + count > self.cap:
            raise RuntimeError(f"HTTP 400 start+count > {self.cap}")
        if "sort" in params:
            if self.sort_mode == "reject":
                raise RuntimeError("HTTP 400 invalid sort")
            if self.sort_mode == "ok":
                assert params["sort"] == "-document-count"
                items = sorted(items, key=lambda x: -(x["docs"] or 0))
        page = items[start:start + count]
        entries = [to_entry(x) for x in page] or [{"@_fa": "true", "error": "Result set was empty"}]
        return {"search-results": {
            "opensearch:totalResults": str(len(items)),
            "opensearch:startIndex": str(start),
            "opensearch:itemsPerPage": str(len(page)),
            "opensearch:Query": {"@role": "request", "@searchTerms": params["query"]},
            "link": [{"@ref": "self", "@href": "..."}],
            "entry": entries,
        }}

    def _aff_match(self, a):
        def m(field, val):
            v = val.lower()
            if field == "AFFIL-COUNTRY":
                return (a["country"] or "").lower() == v
            if field == "AFFIL-CITY":
                return v in (a["city"] or "").lower().split()
            raise AssertionError(field)
        return m

    def _author_match(self, au):
        def m(field, val):
            if field == "AF-ID":
                return val in au["afids"]
            if field == "SUBJAREA":
                return val in au["subj"]
            if field == "AUTHLAST":
                return au["surname"].lower().startswith(val.rstrip("*"))
            raise AssertionError(field)
        return m

    @staticmethod
    def _aff_entry(a):
        return {"@_fa": "true", "link": [], "prism:url": "x",
                "dc:identifier": f"AFFILIATION_ID:{a['id']}", "eid": f"10-s2.0-{a['id']}",
                "affiliation-name": a["name"], "name-variant": [],
                "document-count": None if a["docs"] is None else str(a["docs"]),
                "city": a["city"], "country": a["country"], "parent-affiliation-id": "0"}

    def _author_entry(self, au):
        aff_cur = None
        if au.get("afids"):
            cur = au["afids"][:1] if au.get("current_tr", True) else []
            aff_cur = [{"affiliation-url": "x", "affiliation-id": i,
                        "affiliation-name": f"Kurum {i}", "affiliation-city": "Ankara",
                        "affiliation-country": "Turkey"} for i in cur]
            if au.get("current_foreign"):
                aff_cur = {"affiliation-id": "99", "affiliation-name": "MIT",
                           "affiliation-city": "Cambridge", "affiliation-country": "United States"}
            if au.get("null_aff"):
                aff_cur = None
            if isinstance(aff_cur, list) and len(aff_cur) == 1 and au.get("aff_as_dict"):
                aff_cur = aff_cur[0]
        subj = [{"@abbrev": c, "@frequency": str(10 + k), "$": f"Alan {c}"}
                for k, c in enumerate(au["subj"])]
        return {
            "@_fa": "true", "prism:url": "x",
            "dc:identifier": f"AUTHOR_ID:{au['id']}", "eid": f"9-s2.0-{au['id']}",
            "orcid": au.get("orcid"),
            "preferred-name": {"surname": au["surname"], "given-name": au.get("given"),
                               "initials": "X."},
            "name-variant": [],
            "document-count": None if au["docs"] is None else str(au["docs"]),
            "subject-area": subj[0] if len(subj) == 1 else (subj or None),
            "affiliation-current": aff_cur,
        }

    def _record(self, aid):
        m = self.metrics.get(aid)
        if m is None:
            return None
        core = {"prism:url": "x", "dc:identifier": f"AUTHOR_ID:{aid}",
                "document-count": str(m.get("docs", 0)),
                "cited-by-count": None if m.get("citedby") is None else str(m["citedby"]),
                "citation-count": None if m.get("cit") is None else str(m["cit"])}
        rec = {"@_fa": "true", "@status": "found", "coredata": core,
               "coauthor-count": "12"}
        if m.get("h") is not None:
            rec["h-index"] = str(m["h"])
        return rec

    # -- giriş noktası
    def __call__(self, url, params=None, headers=None, retries=6, timeout=60, min_interval=0.0):
        params = dict(params or {})
        self.calls.append((url, params, headers))
        assert headers and headers.get("X-ELS-APIKey") == FAKE_KEY
        if self.auth_error:
            raise RuntimeError("HTTP 403 https://x\n{\"service-error\": \"not entitled\"}")
        if url == scopus.AFFIL_SEARCH_URL:
            tree = _QueryParser(params["query"]).parse()
            items = [a for a in self.affiliations if _eval(tree, self._aff_match(a))]
            return self._page(items, params, self._aff_entry)
        if url == scopus.AUTHOR_SEARCH_URL:
            tree = _QueryParser(params["query"]).parse()
            items = [a for a in self.authors if _eval(tree, self._author_match(a))]
            return self._page(items, params, self._author_entry)
        prefix = scopus.AUTHOR_RETRIEVAL_URL.split("{")[0]
        if url == scopus.AUTHOR_RETRIEVAL_MULTI_URL:
            assert params.get("view") == "METRICS"
            ids = params[scopus.AUTHOR_RETRIEVAL_MULTI_PARAM].split(",")
            assert len(ids) <= scopus.RETRIEVAL_BATCH
            if not self.query_batch_ok:
                raise RuntimeError("HTTP 404 RESOURCE_NOT_FOUND")
            return self._retrieval_response(ids)
        if url.startswith(prefix):
            assert params.get("view") == "METRICS"
            ids = url[len(prefix):].split(",")
            assert len(ids) <= scopus.RETRIEVAL_BATCH
            if len(ids) > 1 and self.transient_batch_failures > 0:
                self.transient_batch_failures -= 1
                raise RuntimeError(f"İstek 6 denemede başarısız: {url}\nHTTP 504: Gateway Timeout")
            if len(ids) > 1 and not self.batch_ok:
                raise RuntimeError("HTTP 400 multiple ids not supported")
            return self._retrieval_response(ids)
        raise AssertionError(f"beklenmeyen URL {url}")

    def _retrieval_response(self, ids):
        recs = [r for r in (self._record(self.aliases.get(i, i)) for i in ids) if r]
        if len(ids) == 1:
            if not recs:
                raise RuntimeError("HTTP 404 RESOURCE_NOT_FOUND")
            return {"author-retrieval-response": recs}
        return {"author-retrieval-response-list": {"author-retrieval-response": recs}}

    def searches(self, url):
        return [p for u, p, _ in self.calls if u == url]

    def retrievals(self):
        """[(biçim, kimlikler)] -- biçim 'path' ya da 'query'."""
        prefix = scopus.AUTHOR_RETRIEVAL_URL.split("{")[0]
        out = []
        for u, p, _ in self.calls:
            if u == scopus.AUTHOR_RETRIEVAL_MULTI_URL:
                out.append(("query", p[scopus.AUTHOR_RETRIEVAL_MULTI_PARAM].split(",")))
            elif u.startswith(prefix):
                out.append(("path", u[len(prefix):].split(",")))
        return out


class SortFirstPageOnly(FakeScopus):
    """'sort'u yalnızca start=0 sayfasında uygular; sonraki sayfalar varsayılan (ekleme)
    sırasıyla gelir -- tutarsız sunucu sıralaması."""

    def _page(self, items, params, to_entry):
        if int(params["start"]) != 0:
            params = {k: v for k, v in params.items() if k != "sort"}
        return super()._page(items, params, to_entry)


class RejectSortOnLaterPages(FakeScopus):
    """Yazar aramasında 'sort'u ilk sayfada kabul eder, sonraki sayfalarda HTTP 400 verir."""

    def _page(self, items, params, to_entry):
        if (int(params["start"]) != 0 and "sort" in params
                and params["query"].startswith("AF-ID")):
            raise RuntimeError("HTTP 400 sort not allowed for this request")
        return super()._page(items, params, to_entry)


class NoTotalResults(FakeScopus):
    """Yanıtta 'opensearch:totalResults' yok."""

    def _page(self, items, params, to_entry):
        r = super()._page(items, params, to_entry)
        r["search-results"].pop("opensearch:totalResults")
        return r


def aff(i, name, city="Ankara", country="Turkey", docs=1000):
    return {"id": i, "name": name, "city": city, "country": country, "docs": docs}


def au(i, surname, docs, afids, subj=("MEDI",), given="Ad", **kw):
    d = {"id": i, "surname": surname, "given": given, "docs": docs, "afids": list(afids),
         "subj": list(subj)}
    d.update(kw)
    return d


def run_fetch(fake, min_h=10, limit=None, env=None, **patches):
    env = {"ELSEVIER_API_KEY": FAKE_KEY} if env is None else env
    p = {"PAGE_SIZE": 2, "MAX_RESULTS": fake.cap, "RETRIEVAL_BATCH": 2, "AFID_GROUP_SIZE": 25,
         "SORT_EVIDENCE_MIN": 3}
    p.update(patches)
    err = io.StringIO()
    with mock.patch.dict(os.environ, env, clear=True), \
            mock.patch.object(scopus, "http_get_json", side_effect=fake), \
            mock.patch.multiple(scopus, **p), redirect_stderr(err):
        rows = scopus.fetch(min_h=min_h, limit=limit)
    return rows, err.getvalue()


# --- Senaryolar ------------------------------------------------------------------
def basic_world(**kw):
    affs = [aff("60001", "Orta Doğu Teknik Üniversitesi", docs=50000),
            aff("60002", "Boğaziçi Üniversitesi", "Istanbul", docs=30000),
            aff("60003", "Küçük Hastane", "Izmir", docs=None),
            aff("60009", "Turkmen Inst", "Ashgabat", country="Turkmenistan")]
    authors = [
        au("1001", "Yılmaz", 300, ["60001"], ("COMP", "MEDI"), "Ayşe", orcid="0000-0001"),
        au("1002", "Kaya", 50, ["60002"], (), "Mehmet", null_aff=True),   # null alanlar
        au("1003", "Demir", 40, ["60001"], ("PHYS",), "Can", current_foreign=True),
        au("1004", "Ak", 25, ["60003"], ("MEDI",), None, aff_as_dict=True),  # h eşik altı
        au("1005", "Veli", 12, ["60001", "60002"], ("ENGI",), "Ali"),       # iki kurum -> tekrar
        au("1006", "Az", 9, ["60002"], ("MATH",), "Az Yayın"),              # yayın < 10 -> budanır
        au("1007", "Er", 3, ["60003"], ("MATH",), "Er"),
        au("1008", "Missing", 30, ["60002"], ("CHEM",), "Eksik"),          # retrieval'da h yok
        au("1009", "Son", 2, ["60001"], ("ARTS",), "Son"),                 # erken durdurmayla görülmez
    ]
    metrics = {
        "1001": {"h": 45, "cit": 12000, "citedby": 9000, "docs": 310},
        "1002": {"h": 12, "cit": None, "citedby": None, "docs": None},
        "1003": {"h": 30, "cit": 5000, "citedby": 4000, "docs": 40},
        "1004": {"h": 8, "cit": 300, "citedby": 250, "docs": 25},
        "1005": {"h": 10, "cit": 150, "citedby": 140, "docs": 12},
        "1006": {"h": 9, "cit": 200, "citedby": 150, "docs": 9},
        "1008": {"h": None, "cit": 900, "citedby": 800, "docs": 30},
    }
    return FakeScopus(affs, authors, metrics, **kw)


class TestScopusFetch(unittest.TestCase):
    def test_basic_end_to_end(self):
        fake = basic_world()
        rows, err = run_fetch(fake)
        by_id = {r["kaynak_id"]: r for r in rows}
        self.assertEqual([r["kaynak_id"] for r in rows], ["1001", "1002", "1005"])
        a = by_id["1001"]
        self.assertEqual(a["isim"], "Ayşe Yılmaz")
        self.assertEqual((a["h_indeks"], a["atif"], a["yayin"]), (45, 12000, 310))
        self.assertEqual(a["kurum"], "Kurum 60001")
        self.assertEqual(a["alan"], "Alan MEDI")  # en yüksek @frequency
        self.assertEqual(a["orcid"], "0000-0001")
        self.assertEqual(a["atif_yapan_yayin"], 9000)
        self.assertEqual(a["profil_url"],
                         "https://www.scopus.com/authid/detail.uri?authorId=1001")
        # null alanlar çökertmez
        k = by_id["1002"]
        self.assertEqual((k["atif"], k["yayin"], k["kurum"], k["alan"]), (0, 50, "", ""))
        self.assertEqual(by_id["1005"]["isim"], "Ali Veli")
        for r in rows:
            for c in ("isim", "h_indeks", "atif", "yayin", "kurum", "alan", "kaynak_id",
                      "profil_url"):
                self.assertIn(c, r)
            self.assertIsInstance(r["h_indeks"], int)
            self.assertIsInstance(r["atif"], int)
            self.assertIsInstance(r["yayin"], int)

        # Kurum araması: Türkmenistan elendi, 3 kurum; tek AF-ID grubu
        aff_q = fake.searches(scopus.AFFIL_SEARCH_URL)
        self.assertEqual(aff_q[0]["query"], "AFFIL-COUNTRY(turkey)")
        self.assertEqual(aff_q[0]["sort"], "-document-count")
        self.assertEqual(len(aff_q), 2)  # 3 kurum / sayfa 2 (Türkmenistan sorguya uymaz)
        au_q = fake.searches(scopus.AUTHOR_SEARCH_URL)
        self.assertTrue(all(q["query"] == "AF-ID(60001) OR AF-ID(60002) OR AF-ID(60003)"
                            for q in au_q))
        # 9 eşleşme (1005 iki kurumda tek kayıt); yayın sayıları azalan: 300,50 | 40,30 | 25,12 | 9,3 -> son yayın 3 < 10 -> dur (2 görülmez)
        self.assertEqual([q["start"] for q in au_q], [0, 2, 4, 6])
        for q in au_q:
            self.assertLessEqual(q["start"] + q["count"], fake.cap)
        # Yayın sayısı < 10 olanlar için metrik istenmez; yurt dışındaki 1003 atlanır
        retrieved = set()
        prefix = scopus.AUTHOR_RETRIEVAL_URL.split("{")[0]
        for u, p, _ in fake.calls:
            if u.startswith(prefix):
                retrieved.update(u[len(prefix):].split(","))
        self.assertEqual(retrieved, {"1001", "1002", "1004", "1005", "1008"})
        self.assertNotIn("1006", retrieved)
        self.assertNotIn("1003", retrieved)
        self.assertIn("h-index yoktu", err)
        self.assertNotIn(FAKE_KEY, err)

    def test_duplicates_across_groups_deduped(self):
        fake = basic_world()
        rows, _ = run_fetch(fake, AFID_GROUP_SIZE=1)
        ids = [r["kaynak_id"] for r in rows]
        self.assertEqual(sorted(ids), ["1001", "1002", "1005"])
        self.assertEqual(len(ids), len(set(ids)))

    def test_headers_and_insttoken(self):
        fake = basic_world()
        run_fetch(fake, env={"ELSEVIER_API_KEY": FAKE_KEY, "ELSEVIER_INSTTOKEN": "TOK"})
        for _, _, h in fake.calls:
            self.assertEqual(h["X-ELS-APIKey"], FAKE_KEY)
            self.assertEqual(h["X-ELS-Insttoken"], "TOK")
            self.assertEqual(h["Accept"], "application/json")
        for u, p, _ in fake.calls:
            self.assertNotIn(FAKE_KEY, u + str(p))

    def test_missing_key_raises(self):
        with mock.patch.dict(os.environ, {}, clear=True), \
                mock.patch.object(scopus, "http_get_json") as m:
            with self.assertRaises(RuntimeError):
                scopus.fetch()
            m.assert_not_called()
        self.assertEqual(scopus.REQUIRED_ENV, ["ELSEVIER_API_KEY"])
        self.assertIn("ELSEVIER_INSTTOKEN", scopus.OPTIONAL_ENV)

    def test_auth_error_propagates_without_key(self):
        fake = basic_world(auth_error=True)
        with self.assertRaises(RuntimeError) as cm:
            run_fetch(fake)
        self.assertNotIn(FAKE_KEY, str(cm.exception))

    def test_limit_caps_candidates(self):
        fake = basic_world()
        rows, err = run_fetch(fake, limit=1)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1001"])
        self.assertEqual(len(fake.searches(scopus.AUTHOR_SEARCH_URL)), 1)

    def test_sort_rejected_falls_back(self):
        fake = basic_world(sort_mode="reject")
        rows, err = run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1001", "1002", "1005"])
        self.assertIn("reddetti", err)
        au_q = fake.searches(scopus.AUTHOR_SEARCH_URL)
        self.assertTrue(all("sort" not in q for q in au_q[1:]))
        self.assertEqual(au_q[-1]["start"], 8)  # erken durdurma yok: tüm sayfalar (9 kayıt)

    def test_unsorted_results_disable_early_stop(self):
        # Sunucu sort'u sessizce yok sayar; düşük yayınlı kayıt yüksek h'li yazardan önce gelir
        affs = [aff("60001", "ODTÜ")]
        authors = [au("1", "A", 50, ["60001"]), au("2", "B", 3, ["60001"]),
                   au("3", "C", 5, ["60001"]), au("4", "D", 80, ["60001"])]
        metrics = {"1": {"h": 20, "cit": 2000, "citedby": 1, "docs": 50},
                   "4": {"h": 33, "cit": 5000, "citedby": 1, "docs": 80}}
        fake = FakeScopus(affs, authors, metrics, sort_mode="ignore")
        rows, err = run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["4", "1"])
        self.assertIn("sıralı", err)

    def test_probe_avoids_split_when_tail_below_threshold(self):
        affs = [aff("60001", "ODTÜ")]
        authors = [au(str(i), "S%d" % i, d, ["60001"]) for i, d in
                   enumerate([90, 80, 70, 60, 50, 40, 8, 7, 6, 5], 1)]
        metrics = {str(i): {"h": 15, "cit": 900, "citedby": 1, "docs": 1} for i in range(1, 11)}
        fake = FakeScopus(affs, authors, metrics, cap=8)
        rows, err = run_fetch(fake)
        self.assertEqual(len(rows), 6)
        self.assertNotIn("KESİLDİ", err)
        qs = [q["query"] for q in fake.searches(scopus.AUTHOR_SEARCH_URL)]
        self.assertTrue(all(q == "AF-ID(60001)" for q in qs))

    def test_split_by_subject_area_and_surname(self):
        # Tek kurumda tavanı aşan yazar sayısı; hepsi yayın >= 10 -> bölme gerekir.
        affs = [aff("60001", "ODTÜ")]
        authors = []
        n = 0
        for surname in ["Arslan", "Aydın", "Akın", "Altun", "Avcı", "Aksoy", "Bulut",
                        "Çelik", "Şahin", "Öztürk"]:
            n += 1
            authors.append(au(str(n), surname, 100 - n, ["60001"], ("MEDI",)))
        for k in range(5):   # COMP alanında 5 yazar
            n += 1
            authors.append(au(str(n), "Kılıç%d" % k, 50 - k, ["60001"], ("COMP", "MATH")))
        n += 1
        authors.append(au(str(n), "Alansız", 20, ["60001"], ()))  # hiçbir alanı yok -> kalan
        metrics = {str(i): {"h": 11, "cit": 500, "citedby": 1, "docs": 1}
                   for i in range(1, n + 1)}
        fake = FakeScopus(affs, authors, metrics, cap=6)
        rows, err = run_fetch(fake)
        self.assertEqual(sorted(int(r["kaynak_id"]) for r in rows), list(range(1, n + 1)))
        qs = [q["query"] for q in fake.searches(scopus.AUTHOR_SEARCH_URL)]
        self.assertIn("(AF-ID(60001)) AND SUBJAREA(MEDI)", qs)
        self.assertTrue(any("AUTHLAST(a*)" in q for q in qs))
        self.assertTrue(any(q.startswith("(AF-ID(60001)) AND NOT (SUBJAREA(AGRI) OR") for q in qs))
        for q in fake.searches(scopus.AUTHOR_SEARCH_URL):
            self.assertLessEqual(q["start"] + q["count"], 6)
        self.assertNotIn("KESİLDİ", err)

    def test_truncation_logged_loudly(self):
        affs = [aff("60001", "ODTÜ")]
        authors = [au(str(i), "Yılmaz%d" % i, 100 - i, ["60001"], ("MEDI",)) for i in range(1, 9)]
        metrics = {str(i): {"h": 12, "cit": 500, "citedby": 1, "docs": 1} for i in range(1, 9)}
        fake = FakeScopus(affs, authors, metrics, cap=4)
        rows, err = run_fetch(fake)
        self.assertIn("!!! KESİLDİ", err)
        self.assertEqual(len(rows), 4)
        for q in fake.searches(scopus.AUTHOR_SEARCH_URL):
            self.assertLessEqual(q["start"] + q["count"], 4)

    def test_group_bisection(self):
        affs = [aff(str(60000 + k), "K%d" % k, docs=100 * k) for k in range(1, 5)]
        authors = [au(str(i), "S%d" % i, 100 + i, [str(60000 + (i % 4) + 1)]) for i in range(12)]
        metrics = {str(i): {"h": 10 + i, "cit": 500, "citedby": 1, "docs": 1} for i in range(12)}
        fake = FakeScopus(affs, authors, metrics, cap=4)
        rows, err = run_fetch(fake)
        self.assertEqual(sorted(int(r["kaynak_id"]) for r in rows), list(range(12)))
        self.assertEqual(rows[0]["h_indeks"], 21)
        self.assertIn("ikiye", err)
        self.assertNotIn("KESİLDİ", err)

    def test_affiliation_split_by_city(self):
        affs = [aff(str(60000 + k), "K%d" % k, "Istanbul" if k % 2 else "Ankara", docs=k)
                for k in range(1, 6)]
        affs.append(aff("69999", "İlçe Kurumu", "Kadıköy", docs=3))  # hiçbir il eşleşmez
        authors = [au("1", "A", 50, ["69999"]), au("2", "B", 50, ["60003"])]
        metrics = {"1": {"h": 20, "cit": 900, "citedby": 1, "docs": 50},
                   "2": {"h": 19, "cit": 800, "citedby": 1, "docs": 50}}
        fake = FakeScopus(affs, authors, metrics, cap=4)
        rows, err = run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1", "2"])
        qs = [q["query"] for q in fake.searches(scopus.AFFIL_SEARCH_URL)]
        self.assertIn("(AFFIL-COUNTRY(turkey)) AND AFFIL-CITY(istanbul)", qs)
        self.assertTrue(any(" AND NOT (AFFIL-CITY(adana) OR" in q for q in qs))

    def test_batch_retrieval_unsupported_falls_back_to_single(self):
        # Ne yol ne de sorgu-parametresi biçimi çoklu kimlik kabul ediyor
        fake = basic_world(batch_ok=False, query_batch_ok=False)
        rows, err = run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1001", "1002", "1005"])
        self.assertIn("tek tek moda geçildi", err)
        # 5 aday, parti 2: [1001,1002] [1004,1005] -> ikisi de başarısız (art arda 2) -> tek tek
        forms = fake.retrievals()
        self.assertEqual([len(ids) for f, ids in forms if f == "path"], [2, 1, 1, 2, 1, 1, 1])
        self.assertEqual(sum(1 for f, _ in forms if f == "query"), 2)

    # --- İnceleme sırasında bulunan hatalar için regresyon testleri -----------------
    def test_sort_lost_mid_query_over_cap_is_not_silent(self):
        # Sunucu sort'u yalnızca ilk sayfada uygular. Yoklama (5000. sıra) tesadüfen düşük
        # yayınlı ve sıralı görünür; eski kod sorguyu "sığar" sayıp tavanda (8) kesiyor,
        # 9-11 numaralı yazarları (yayın 50/40/30, h=12) KESİLDİ logu olmadan kaybediyordu.
        affs = [aff("60001", "ODTÜ")]
        surnames = ["Arslan", "Bulut", "Celik", "Demir", "Erdem", "Fidan", "Gul", "Hakan",
                    "Isik", "Kaya", "Lale", "Mert"]
        order = [90, 80, 15, 70, 3, 60, 9, 5, 50, 40, 30, 2]
        authors = [au(str(i), s, d, ["60001"]) for i, (s, d) in enumerate(zip(surnames, order), 1)]
        metrics = {str(i): {"h": 12, "cit": 100 + i, "citedby": 1, "docs": 1} for i in range(1, 13)}
        fake = SortFirstPageOnly(affs, authors, metrics, cap=8)
        rows, err = run_fetch(fake, SORT_EVIDENCE_MIN=2)
        want = sorted(int(a["id"]) for a in authors if a["docs"] >= 10)
        self.assertEqual(want, [1, 2, 3, 4, 6, 9, 10, 11])
        self.assertEqual(sorted(int(r["kaynak_id"]) for r in rows), want)
        self.assertIn("sıralı değil", err)
        self.assertNotIn("KESİLDİ", err)
        # Güven kaybından sonra 'sort' bir daha gönderilmez (sayfalar karışmaz)
        au_q = fake.searches(scopus.AUTHOR_SEARCH_URL)
        first_unsorted = next(k for k, q in enumerate(au_q) if "sort" not in q)
        self.assertTrue(all("sort" not in q for q in au_q[first_unsorted:]))
        for q in au_q:
            self.assertLessEqual(q["start"] + q["count"], 8)

    def test_sort_lost_mid_query_on_last_split_level_logs_truncation(self):
        # Bölünemeyen (son düzey) sorguda aynı durum: kayıp olabilir ama KESİLDİ loglanmalı
        affs = [aff("60001", "ODTÜ")]
        order = [90, 80, 15, 70, 3, 60, 9, 5, 50, 40, 30, 2]
        authors = [au(str(i), "Sahin%d" % i, d, ["60001"]) for i, d in enumerate(order, 1)]
        metrics = {str(i): {"h": 12, "cit": 1, "citedby": 1, "docs": 1} for i in range(1, 13)}
        fake = SortFirstPageOnly(affs, authors, metrics, cap=8)
        rows, err = run_fetch(fake, SORT_EVIDENCE_MIN=2)
        self.assertIn("!!! KESİLDİ", err)
        self.assertIn("AUTHLAST(s*)", err)

    def test_sort_rejected_mid_query_restarts_unsorted(self):
        # 1. sayfa sıralı (90,80); 2. sayfada sort HTTP 400 -> eski kod sıralamasız sırayla
        # start=2'den devam edip varsayılan sıradaki ilk iki yazarı (50, 40) kaybediyordu.
        affs = [aff("60001", "ODTÜ")]
        order = [50, 40, 90, 80, 3, 2]
        authors = [au(str(i), "S%d" % i, d, ["60001"]) for i, d in enumerate(order, 1)]
        metrics = {str(i): {"h": 12, "cit": 1, "citedby": 1, "docs": 1} for i in range(1, 7)}
        fake = RejectSortOnLaterPages(affs, authors, metrics)
        rows, err = run_fetch(fake)
        self.assertEqual(sorted(int(r["kaynak_id"]) for r in rows), [1, 2, 3, 4])
        self.assertIn("reddetti", err)
        self.assertIn("baştan sıralamasız", err)

    def test_affiliation_search_inconsistent_sort_restarts(self):
        # Kurum aramasında sunucu sort'u yalnızca ilk sayfada uygular; eski kod sayfaları
        # karıştırıp 60000 kurumunu (ve onun yazarını) sessizce kaybediyordu.
        docs = [5, 300, 900, 200, 800, 700, 600, 500, 400]
        affs = [aff(str(60000 + k), "K%d" % k, docs=d) for k, d in enumerate(docs)]
        authors = [au("1", "A", 50, ["60000"]), au("2", "B", 40, ["60002"])]
        metrics = {"1": {"h": 20, "cit": 1, "citedby": 1, "docs": 50},
                   "2": {"h": 15, "cit": 1, "citedby": 1, "docs": 40}}
        fake = SortFirstPageOnly(affs, authors, metrics)
        rows, err = run_fetch(fake, PAGE_SIZE=4)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1", "2"])
        self.assertIn("bu uç noktada sıralama kapatıldı", err)
        aff_q = fake.searches(scopus.AFFIL_SEARCH_URL)
        self.assertEqual([("sort" in q, q["start"]) for q in aff_q],
                         [(True, 0), (True, 4), (False, 0), (False, 4), (False, 8)])

    def test_transient_batch_failure_keeps_batching(self):
        # Tek bir geçici toplu hata tüm çalışmayı tek kimlik moduna (25 kat kota) geçirmemeli
        affs = [aff("60001", "ODTÜ")]
        authors = [au(str(i), "S%d" % i, 100 - i, ["60001"]) for i in range(1, 21)]
        metrics = {str(i): {"h": 12, "cit": 1, "citedby": 1, "docs": 1} for i in range(1, 21)}
        fake = FakeScopus(affs, authors, metrics, transient_batch_failures=1)
        rows, err = run_fetch(fake, PAGE_SIZE=200)
        self.assertEqual(len(rows), 20)
        self.assertNotIn("tek tek moda geçildi", err)
        forms = fake.retrievals()
        singles = [ids for f, ids in forms if len(ids) == 1]
        self.assertEqual(len(singles), 2)          # yalnızca başarısız partinin iki kimliği
        self.assertEqual(len(forms), 1 + 1 + 2 + 9)  # hata + alternatif biçim + 2 tekli + 9 parti

    def test_batch_falls_back_to_query_param_form(self):
        fake = basic_world(batch_ok=False, query_batch_ok=True)
        rows, err = run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1001", "1002", "1005"])
        self.assertIn("diğer çoklu biçime (query)", err)
        # yol biçimi başarısız -> sorgu biçimi başarılı ve kalıcı; tek kimlik her zaman yol biçimi
        self.assertEqual(fake.retrievals(), [("path", ["1001", "1002"]),
                                             ("query", ["1001", "1002"]),
                                             ("query", ["1008", "1004"]),
                                             ("path", ["1005"])])

    def test_batch_response_missing_ids_retried_singly(self):
        # Toplu yanıt 2 (22'ye birleştirilmiş) ve 3 (silinmiş) için kayıt döndürmüyor / başka
        # kimlikle döndürüyor. Eksikler tek tek istenmeli; 22 satırı 2'nin arama bilgisini almalı.
        affs = [aff("60001", "ODTÜ")]
        authors = [au("1", "Bir", 50, ["60001"]), au("2", "Iki", 40, ["60001"]),
                   au("3", "Uc", 30, ["60001"])]
        metrics = {"1": {"h": 20, "cit": 900, "citedby": 1, "docs": 50},
                   "22": {"h": 15, "cit": 500, "citedby": 1, "docs": 41}}
        fake = FakeScopus(affs, authors, metrics, aliases={"2": "22"})
        rows, err = run_fetch(fake, RETRIEVAL_BATCH=3)
        self.assertEqual([(r["kaynak_id"], r["isim"], r["kurum"]) for r in rows],
                         [("1", "Ad Bir", "Kurum 60001"), ("22", "Ad Iki", "Kurum 60001")])
        self.assertEqual(rows[1]["profil_url"],
                         "https://www.scopus.com/authid/detail.uri?authorId=22")
        self.assertEqual(fake.retrievals(), [("path", ["1", "2", "3"]), ("path", ["2"]),
                                             ("path", ["3"])])
        self.assertIn("1 yazar kimliğinin metrikleri alınamadı", err)

    def test_alt_form_returning_nothing_is_not_adopted(self):
        # Sorgu-parametresi biçimi 200 dönüp kayıt vermiyorsa ona kalıcı geçilmemeli
        class EmptyQueryForm(FakeScopus):
            def __call__(self, url, params=None, **kw):
                if url == scopus.AUTHOR_RETRIEVAL_MULTI_URL:
                    self.calls.append((url, dict(params or {}), kw.get("headers")))
                    return {"author-retrieval-response-list": {}}
                return super().__call__(url, params, **kw)
        w = basic_world()
        fake = EmptyQueryForm(w.affiliations, w.authors, w.metrics, batch_ok=False)
        rows, err = run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1001", "1002", "1005"])
        self.assertEqual(sum(1 for f, _ in fake.retrievals() if f == "query"), 2)
        self.assertNotIn("diğer çoklu biçime", err)
        self.assertIn("tek tek moda geçildi", err)

    def test_missing_total_results_still_paginates(self):
        affs = [aff("60001", "ODTÜ"), aff("60002", "Hacettepe")]
        authors = [au("1", "A", 50, ["60001"]), au("2", "B", 40, ["60002"]),
                   au("3", "C", 30, ["60001"]), au("4", "D", 3, ["60001"])]
        metrics = {"1": {"h": 20, "cit": 1, "citedby": 1, "docs": 50},
                   "2": {"h": 15, "cit": 1, "citedby": 1, "docs": 40},
                   "3": {"h": 11, "cit": 1, "citedby": 1, "docs": 30}}
        fake = NoTotalResults(affs, authors, metrics)
        rows, err = run_fetch(fake)
        self.assertEqual([r["kaynak_id"] for r in rows], ["1", "2", "3"])
        self.assertIn("totalResults", err)

    def test_foreign_filter_tolerates_country_spelling(self):
        # Kurum kimliği Türkiye listesinde değil, ülke yazımı farklı -> yurt dışı sayılmamalı
        affs = [aff("60001", "ODTÜ")]
        authors = [au("1", "A", 50, ["60001"])]
        metrics = {"1": {"h": 20, "cit": 1, "citedby": 1, "docs": 50}}
        fake = FakeScopus(affs, authors, metrics)
        orig = fake._author_entry

        def entry(a):
            e = orig(a)
            e["affiliation-current"] = {"affiliation-id": "60777", "affiliation-name": "X Üniv.",
                                        "affiliation-country": "Republic of Türkiye"}
            return e
        fake._author_entry = entry
        rows, err = run_fetch(fake)
        self.assertEqual([(r["kaynak_id"], r["kurum"]) for r in rows], [("1", "X Üniv.")])


class TestScopusRandomized(unittest.TestCase):
    """Rastgele dünyalar: dürüst sıralayan / sort'u reddeden / sort'u sonraki sayfalarda
    reddeden sunucularla, küçük sayfa ve tavanlarla (bölme, yoklama, erken durdurma, grup
    ikiye bölme). Özellik: KESİLDİ/EKSİK loglanmadıysa sonuç TAM olarak beklenen kümedir;
    hiçbir durumda yurt dışı / eşik altı / eşleşmeyen yazar dönmez."""

    def test_exact_unless_flagged(self):
        import random
        surn = ["Arslan", "Aydın", "Bulut", "Çelik", "Şahin", "Öztürk", "Ünal", "Işık", "İnce",
                "Kaya", "Yılmaz", "Demir", "Zengin", "Xu", "Güneş", "Erdem", "Tan", "Uçar"]
        servers = {"ok": FakeScopus, "reject": FakeScopus, "rejectlater": RejectSortOnLaterPages}
        flagged = 0
        for seed in range(250):
            rnd = random.Random(seed)
            affs = [aff(str(60000 + k), "K%d" % k, rnd.choice(["Ankara", "Istanbul", "Kadıköy"]),
                        docs=rnd.choice([None, rnd.randint(0, 9999)]))
                    for k in range(rnd.randint(1, 9))]
            affs.append(aff("70000", "Foreign U", "Baku", country="Azerbaijan"))
            tr = [a["id"] for a in affs if a["country"] == "Turkey"]
            authors, metrics = [], {}
            for i in range(1, rnd.randint(2, 40)):
                kw = rnd.choice([{}, {}, {}, {"current_foreign": True}, {"null_aff": True}])
                docs = rnd.choice([rnd.randint(0, 120), rnd.randint(0, 15)])
                authors.append(au(str(i), rnd.choice(surn) + str(i), docs,
                                  rnd.sample(tr + ["70000"], k=rnd.randint(1, min(2, len(tr) + 1))),
                                  tuple(rnd.sample(["MEDI", "COMP", "PHYS", "MATH"], k=rnd.randint(0, 2))),
                                  **kw))
                if rnd.random() < 0.95:
                    metrics[str(i)] = {"h": rnd.randint(0, docs), "cit": rnd.randint(0, 999),
                                       "citedby": 1, "docs": docs}
            min_h, kind = rnd.choice([5, 10, 12]), rnd.choice(sorted(servers))
            kwargs = {"sort_mode": "reject"} if kind == "reject" else {}
            fake = servers[kind](affs, authors, metrics, cap=rnd.choice([4, 6, 8, 5000]), **kwargs)
            rows, err = run_fetch(fake, min_h=min_h, PAGE_SIZE=rnd.choice([1, 2, 3]),
                                  AFID_GROUP_SIZE=rnd.choice([1, 2, 25]),
                                  RETRIEVAL_BATCH=rnd.choice([1, 2, 3]),
                                  SORT_EVIDENCE_MIN=rnd.choice([1, 3]))
            want = {a["id"] for a in authors
                    if set(a["afids"]) & set(tr) and not a.get("current_foreign")
                    and a["docs"] >= min_h and a["id"] in metrics
                    and metrics[a["id"]]["h"] >= min_h}
            got = [r["kaynak_id"] for r in rows]
            self.assertEqual(len(got), len(set(got)), f"seed {seed}: tekrar")
            self.assertLessEqual(set(got), want, f"seed {seed} {kind}: fazladan yazar")
            if "KESİLDİ" in err or "EKSİK" in err:
                flagged += 1
            else:
                self.assertEqual(set(got), want, f"seed {seed} {kind}: sessiz kayıp")
            for q in fake.searches(scopus.AUTHOR_SEARCH_URL) + fake.searches(scopus.AFFIL_SEARCH_URL):
                self.assertLessEqual(q["start"] + q["count"], fake.cap)
        self.assertLess(flagged, 50)


class TestScopusParsing(unittest.TestCase):
    def test_retrieval_variants(self):
        rec = {"coredata": {"dc:identifier": "AUTHOR_ID:7", "citation-count": "100",
                            "cited-by-count": "90", "document-count": "20"}, "h-index": "11"}
        for data in ({"author-retrieval-response": [rec]},
                     {"author-retrieval-response": rec},
                     {"author-retrieval-response-list": {"author-retrieval-response": [rec]}},
                     [rec]):
            recs = [scopus._parse_record(r, ["7"]) for r in scopus._retrieval_records(data)]
            self.assertEqual([(r["id"], r["h"], r["citations"], r["docs"]) for r in recs],
                             [("7", 11, 100, 20)])
        self.assertEqual(scopus._retrieval_records({}), [])
        self.assertEqual(scopus._retrieval_records(None), [])
        self.assertIsNone(scopus._parse_record({"@status": "not_found"}, ["1", "2"]))

    def test_enhanced_profile_fallback(self):
        rec = {"coredata": {"dc:identifier": "AUTHOR_ID:8", "citation-count": None},
               "h-index": "14",
               "author-profile": {
                   "preferred-name": {"given-name": "Zeynep", "surname": "Ak"},
                   "affiliation-current": {"affiliation": {
                       "@affiliation-id": "60001",
                       "ip-doc": {"afdispname": "ODTÜ", "address": {"country": "Türkiye"}}}}},
               "subject-areas": {"subject-area": [{"@abbrev": "PHYS", "$": "Physics"}]}}
        p = scopus._parse_record(rec, ["8"])
        run = scopus._Run({}, 10, None)
        row = scopus._to_row("8", {}, p, run)
        self.assertEqual((row["isim"], row["kurum"], row["alan"], row["h_indeks"], row["atif"]),
                         ("Zeynep Ak", "ODTÜ", "Physics", 14, 0))

    def test_empty_search_result(self):
        data = {"search-results": {"opensearch:totalResults": "0",
                                   "entry": [{"@_fa": "true", "error": "Result set was empty"}]}}
        self.assertEqual(scopus._parse_search(data), (0, []))
        self.assertEqual(scopus._parse_search({"search-results": None}), (None, []))

    def test_helpers(self):
        self.assertEqual(scopus._strip_prefix_id("AUTHOR_ID:57190000001"), "57190000001")
        self.assertEqual(scopus._strip_prefix_id("9-s2.0-123"), "123")
        self.assertTrue(scopus._is_tr_country("Türkiye"))
        self.assertTrue(scopus._is_tr_country("TURKEY"))
        self.assertFalse(scopus._is_tr_country("Turkmenistan"))
        self.assertTrue(scopus._is_tr_country("Republic of Türkiye"))
        self.assertTrue(scopus._is_tr_country("Turkey (Türkiye)"))
        self.assertFalse(scopus._is_tr_country("Turks and Caicos Islands"))
        self.assertFalse(scopus._is_tr_country("Cyprus"))
        self.assertEqual(len(scopus.TR_CITIES), 81)
        self.assertEqual(len(scopus.SUBJECT_AREA_CODES), 27)


if __name__ == "__main__":
    unittest.main()
