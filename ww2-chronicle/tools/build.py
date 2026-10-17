#!/usr/bin/env python3
"""WW2 Chronicle build: validate content, build data/index.json, merge sources into
data/sources/all.json, and report problems.

Usage: python3 tools/build.py [--strict]
"""
import json, os, re, sys, glob, datetime, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, 'data', *p)

MONTHS = []
y, m = 1939, 9
while (y, m) <= (1945, 9):
    MONTHS.append(f"{y}-{m:02d}")
    m += 1
    if m == 13:
        y, m = y + 1, 1
ORDER = ['prologue'] + MONTHS + ['epilogue']

KITS = {'map', 'conference', 'signing', 'speech', 'radio', 'portrait', 'telegram', 'warroom', 'battle', 'air',
        'city', 'naval', 'landing', 'street', 'memorial', 'atomic', 'factory', 'train', 'flag', 'enigma'}

problems = []


def warn(msg):
    problems.append(msg)


def load(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:  # noqa
        warn(f"JSON error in {os.path.relpath(path, ROOT)}: {e}")
        return None


def words(obj):
    n = 0
    if isinstance(obj, str):
        return len(obj.split())
    if isinstance(obj, list):
        return sum(words(x) for x in obj)
    if isinstance(obj, dict):
        return sum(words(v) for k, v in obj.items() if k not in ('sourceIds', 'theater', 'date', 'id'))
    return n


def char_ids():
    ids = set()
    src = open(os.path.join(ROOT, 'assets', 'film', 'figures.js'), encoding='utf-8').read()
    for m_ in re.finditer(r"\b(?:def|mil|sold)\('([a-z0-9_]+)'", src):
        ids.add(m_.group(1))
    return ids


def film_duration(film):
    """Mirror of film.js timing (approximate for kits with custom minimums)."""
    LEAD, GAP, TAIL, TITLE, END = 1.1, 0.3, 1.3, 5.2, 5.5
    t = TITLE
    for sc in film.get('scenes', []):
        lt = LEAD
        for L in sc.get('lines', []):
            n = max(len(L.get('en', '')), len(L.get('tr', '')))
            d = min(max(1.5 + n / 15.5, 2.6), 9.5)
            lt += d + GAP
        mind = 7
        if sc.get('kit') == 'map':
            p = sc.get('params', {})
            na, nm = len(p.get('arrows', [])[:10]), len(p.get('markers', [])[:12])
            ta = (1.0 + (na - 1) * 0.9 + 2.4) if na else 0
            tm = (0.8 + (nm - 1) * 0.7 + 1.5) if nm else 0
            mind = max(8, 2.5 + max(ta, tm))
        elif sc.get('kit') in ('memorial', 'signing'):
            mind = 8
        elif sc.get('kit') == 'atomic':
            mind = 9
        t += max(mind, lt - GAP + TAIL)
    return round(t + END)


# ---------------------------------------------------------------- characters
PEOPLE_ORDER = ['hitler', 'churchill', 'roosevelt', 'stalin', 'lenin',
                'truman', 'de_gaulle', 'chiang', 'eisenhower', 'zhukov', 'montgomery', 'macarthur', 'chamberlain',
                'mussolini', 'hirohito', 'tojo', 'goering', 'goebbels', 'himmler', 'rommel', 'yamamoto', 'petain',
                'inonu', 'franco', 'ataturk']
# how each name is written in the English chapters (for counting mentions)
PEOPLE_NAMES = {
    'hitler': r'Hitler', 'churchill': r'Churchill', 'roosevelt': r'Roosevelt', 'stalin': r'Stalin(?!grad|o)',
    'lenin': r'Lenin(?!grad)', 'mussolini': r'Mussolini', 'hirohito': r'Hirohito', 'tojo': r'T[oō]j[oō]',
    'goering': r'G(?:ö|oe)ring', 'goebbels': r'Goebbels', 'himmler': r'Himmler', 'truman': r'Truman',
    'de_gaulle': r'de Gaulle', 'chiang': r'Chiang', 'eisenhower': r'Eisenhower', 'zhukov': r'Zhukov',
    'montgomery': r'Montgomery', 'macarthur': r'MacArthur', 'rommel': r'Rommel', 'yamamoto': r'Yamamoto',
    'chamberlain': r'Chamberlain', 'petain': r'P[ée]tain', 'franco': r'Franco(?![-‐–])', 'inonu': r'(?:İ|I)n[öo]n[üu]',
    'ataturk': r'Atat[üu]rk',
}


def load_people():
    out = []
    for f in sorted(glob.glob(D('people', '*.json'))):
        b = os.path.basename(f)
        if b.startswith('_') or b == 'index.json':
            continue
        pr = load(f)
        if not isinstance(pr, dict) or not pr.get('id'):
            continue
        for lang in ('en', 'tr'):
            if not isinstance(pr.get(lang), dict) or not pr[lang].get('name'):
                warn(f"people/{b}: no {lang} name")
        out.append(pr)
    rank = {k: i for i, k in enumerate(PEOPLE_ORDER)}
    out.sort(key=lambda p: (rank.get(p['id'], 999), p['id']))
    return out


def people_index(profiles, chapters, stats):
    """data/people/index.json: who is where in the films and the chapters."""
    films = {}
    for ch in chapters:
        fp = D('films', ch['id'] + '.json')
        if ch.get('film') and os.path.exists(fp):
            films[ch['id']] = load(fp) or {}
    texts = {}
    for ch in chapters:
        mo = load(D('months', ch['id'] + '.json')) or {}
        texts[ch['id']] = json.dumps(mo.get('en', {}), ensure_ascii=False)
    people, words_en, words_tr = [], 0, 0
    for pr in profiles:
        pid = pr['id']
        apps = []
        for cid in ORDER:
            fi = films.get(cid)
            if not fi:
                continue
            for i, sc in enumerate(fi.get('scenes', [])):
                lines = sum(1 for L in sc.get('lines', []) if L.get('speaker') == pid)
                if pid in (sc.get('characters') or []) or lines:
                    cap = sc.get('caption') or {}
                    apps.append({'ch': cid, 'i': i, 'cap': {'en': cap.get('en', ''), 'tr': cap.get('tr', '')}, 'kit': sc.get('kit'), 'lines': lines})
        rx = re.compile(PEOPLE_NAMES.get(pid, re.escape(pr.get('en', {}).get('name', pid).split()[-1])))
        men = [(cid, len(rx.findall(texts.get(cid, '')))) for cid in ORDER]
        men = [m for m in men if m[1]]
        we = sum(words(x.get('paragraphs', [])) for x in pr.get('en', {}).get('sections', []))
        wt = sum(words(x.get('paragraphs', [])) for x in pr.get('tr', {}).get('sections', []))
        words_en += words(pr.get('en', {}))
        words_tr += words(pr.get('tr', {}))
        for m in pr.get('months', []):
            if m not in ORDER:
                warn(f"people/{pid}: unknown chapter {m}")
        people.append({
            'id': pid, 'featured': bool(pr.get('featured')), 'camp': pr.get('camp'), 'born': pr.get('born'), 'died': pr.get('died'),
            'months': pr.get('months', []),
            'en': {k: pr.get('en', {}).get(k, '') for k in ('name', 'role', 'nation', 'summary')},
            'tr': {k: pr.get('tr', {}).get(k, '') for k in ('name', 'role', 'nation', 'summary')},
            'films': apps,
            'mentions': {'total': sum(n for _, n in men), 'chapters': len(men), 'top': sorted(men, key=lambda m: -m[1])[:10]},
            'words': {'en': we, 'tr': wt},
            'sources': len(pr.get('sources', [])),
        })
    os.makedirs(D('people'), exist_ok=True)
    with open(D('people', 'index.json'), 'w', encoding='utf-8') as f:
        json.dump({'people': people}, f, ensure_ascii=False, separators=(',', ':'))
    stats['people'] = len(people)
    stats['people_words_en'] = words_en
    stats['people_words_tr'] = words_tr


def main():
    strict = '--strict' in sys.argv
    known_chars = char_ids()
    # ---------------- sources
    all_src, aliases, by_key, stats_src = [], {}, {}, {'files': 0, 'raw': 0}
    def add_source(s):
        stats_src['raw'] += 1
        url = (s.get('url') or '').strip()
        if url:
            key = re.sub(r'^https?://(www\.)?', '', url.lower()).rstrip('/')
        else:
            key = re.sub(r'[^a-z0-9]+', '', ((s.get('author') or '') + '|' + (s.get('title') or '')).lower())
        if not key:
            key = s['id']
        if key in by_key:
            canon = by_key[key]
            aliases[s['id']] = canon['id']
            canon['months'] = sorted(set(canon.get('months', []) + (s.get('months') or [])))
            if s.get('topics'):
                canon['topics'] = sorted(set(canon.get('topics', []) + s['topics']))
            return
        entry = {k: s.get(k) for k in ('id', 'type', 'author', 'title', 'publisher', 'year', 'url', 'months', 'note', 'topics', 'verified') if s.get(k) not in (None, '', [])}
        entry['months'] = sorted(set(s.get('months') or []))
        by_key[key] = entry
        all_src.append(entry)

    for f in sorted(glob.glob(D('sources', '*.json'))):
        if os.path.basename(f) == 'all.json':
            continue
        arr = load(f)
        if not isinstance(arr, list):
            continue
        stats_src['files'] += 1
        for s in arr:
            if isinstance(s, dict) and 'id' in s:
                add_source(s)
    # the character profiles' sources join the bibliography under the topic 'people'
    profiles = load_people()
    for pr in profiles:
        for s in pr.get('sources', []):
            if isinstance(s, dict) and s.get('id'):
                add_source(dict(s, topics=['people'], verified=bool(s.get('checked')) or None))
    with_url = sum(1 for s in all_src if s.get('url'))
    types = {}
    for s in all_src:
        types[s.get('type', 'other')] = types.get(s.get('type', 'other'), 0) + 1
    src_ids = {s['id'] for s in all_src} | set(aliases)

    # ---------------- chapters
    chapters = []
    tot = {'words_en': 0, 'words_tr': 0, 'films': 0, 'film_seconds': 0, 'lines': 0, 'quotes': 0}
    for cid in ORDER:
        mp = D('months', cid + '.json')
        fp = D('films', cid + '.json')
        if not os.path.exists(mp):
            warn(f"missing month file {cid}")
            continue
        mo = load(mp)
        if not mo:
            continue
        en, tr = mo.get('en', {}), mo.get('tr', {})
        for lang, o in (('en', en), ('tr', tr)):
            for k in ('title', 'dek', 'summary', 'keyDates', 'sections'):
                if k not in o:
                    warn(f"{cid}: {lang} missing '{k}'")
        if len(en.get('sections', [])) != len(tr.get('sections', [])):
            warn(f"{cid}: EN/TR section count differs")
        if len(en.get('keyDates', [])) != len(tr.get('keyDates', [])):
            warn(f"{cid}: EN/TR keyDates count differs")
        for sid in mo.get('sourceIds', []):
            if sid not in src_ids:
                warn(f"{cid}: unknown sourceId {sid}")
        we, wt = words(en), words(tr)
        tot['words_en'] += we
        tot['words_tr'] += wt
        ch = {
            'id': cid,
            'kind': 'prologue' if cid == 'prologue' else 'epilogue' if cid == 'epilogue' else 'month',
            'year': mo.get('year'),
            'month': mo.get('month'),
            'en': {'title': en.get('title', ''), 'dek': en.get('dek', '')},
            'tr': {'title': tr.get('title', ''), 'dek': tr.get('dek', '')},
            'theaters': mo.get('theaters', []),
            'words': {'en': we, 'tr': wt},
            'sources': len(mo.get('sourceIds', [])),
        }
        if os.path.exists(fp):
            fi = load(fp)
            if fi:
                ch['film'] = {'title': fi.get('title', {}), 'dur': film_duration(fi), 'scenes': len(fi.get('scenes', []))}
                tot['films'] += 1
                tot['film_seconds'] += ch['film']['dur']
                extra = {c.get('id') for c in fi.get('newCharacters', []) if isinstance(c, dict)}
                for i, sc in enumerate(fi.get('scenes', [])):
                    if sc.get('kit') not in KITS:
                        warn(f"{cid} film scene {i}: unknown kit {sc.get('kit')}")
                    for c in sc.get('characters', []):
                        if c not in known_chars and c not in extra and c not in ('crowd', 'narrator'):
                            warn(f"{cid} film: unknown character '{c}'")
                    for L in sc.get('lines', []):
                        tot['lines'] += 1
                        if L.get('type') in ('quote', 'reported', 'document'):
                            tot['quotes'] += 1
                            for sid in L.get('sourceIds', []):
                                if sid not in src_ids:
                                    warn(f"{cid} film: unknown sourceId {sid}")
                        if not L.get('en') or not L.get('tr'):
                            warn(f"{cid} film: line missing en/tr")
                        sp = L.get('speaker')
                        if sp and sp not in known_chars and sp not in extra and sp not in ('narrator', 'crowd'):
                            warn(f"{cid} film: unknown speaker '{sp}'")
        else:
            warn(f"missing film {cid}")
        chapters.append(ch)

    stats = {
        'chapters': len(chapters),
        'months': sum(1 for c in chapters if c['kind'] == 'month'),
        'words_en': tot['words_en'],
        'words_tr': tot['words_tr'],
        'films': tot['films'],
        'film_minutes': round(tot['film_seconds'] / 60),
        'film_lines': tot['lines'],
        'film_quotes': tot['quotes'],
        'sources_unique': len(all_src),
        'sources_raw': stats_src['raw'],
        'sources_with_url': with_url,
        'sources_by_type': types,
        'sources_search_verified': sum(1 for s in all_src if s.get('verified') is True),
    }
    people_index(profiles, chapters, stats)
    # per-chapter resolved source lists (small files the chapter pages load)
    canon = {s['id']: s for s in all_src}
    def resolve(ids):
        out, seen = [], set()
        for sid in ids:
            c = canon.get(aliases.get(sid, sid))
            if c and c['id'] not in seen:
                seen.add(c['id'])
                out.append(c)
        return out
    os.makedirs(D('srcmap'), exist_ok=True)
    for ch in chapters:
        ids = []
        mo = load(D('months', ch['id'] + '.json')) or {}
        ids += mo.get('sourceIds', [])
        for lang in ('en', 'tr'):
            for v in (mo.get(lang, {}).get('voices') or []) + (mo.get(lang, {}).get('historians') or []):
                ids += v.get('sourceIds', [])
        fp = D('films', ch['id'] + '.json')
        if os.path.exists(fp):
            fi = load(fp) or {}
            ids += fi.get('sourceIds', [])
            for sc in fi.get('scenes', []):
                for L in sc.get('lines', []):
                    ids += L.get('sourceIds', [])
        with open(D('srcmap', ch['id'] + '.json'), 'w', encoding='utf-8') as f:
            json.dump({'sources': resolve(ids), 'aliases': {k: v for k, v in aliases.items() if k in set(ids)}}, f, ensure_ascii=False, separators=(',', ':'))
    tk = load(D('extra', 'turkey.json')) or {}
    with open(D('srcmap', 'turkey.json'), 'w', encoding='utf-8') as f:
        json.dump({'sources': resolve(tk.get('sourceIds', [])), 'aliases': {}}, f, ensure_ascii=False, separators=(',', ':'))
    # fact-check summary from the logs in data/factcheck (A.json ... I.json):
    # one group per (chapter, language, reason), with the readable before/after pairs
    INTERNAL = {'speaker', 'type', 'sourceIds', 'kit', 'pose', 'shot', 'setting', 'settings', 'props', 'cast'}
    rtr_path = D('factcheck', 'reasons_tr.json')
    rtr = load(rtr_path) if os.path.exists(rtr_path) else {}
    rfix_path = D('factcheck', 'reasons_fix.json')  # plain-language rewrites of a few notes
    rfix = load(rfix_path) if os.path.exists(rfix_path) else {}
    rkey = lambda r: hashlib.sha1(r.encode('utf-8')).hexdigest()[:10]

    def readable(fld, v):
        if not isinstance(v, str) or v.lstrip().startswith(('[', '{')):
            return None
        last = re.split(r'[.\[\]]+', fld.strip('.]'))[-1] if fld else ''
        return None if last in INTERNAL else v

    fc_total, fc_notes, fc_chapters, groups, gi = 0, 0, {}, [], {}
    for fp in sorted(glob.glob(D('factcheck', '[A-Z].json'))):
        log = load(fp)
        fc_notes += len(log.get('notes', []))
        for c in log.get('corrections', []):
            fld = c.get('field', '')
            m = re.search(r'(?:^|\.)(en|tr)(?:\.|$|\[)', fld)
            lang = m.group(1) if m else 'meta'
            ch = c.get('chapter', '?')
            reason = (c.get('reason') or '').strip()
            fc_total += 1
            fc_chapters[ch] = fc_chapters.get(ch, 0) + 1
            k = (ch, lang, reason)
            if k not in gi:
                gi[k] = len(groups)
                fx = rfix.get(rkey(reason), {})
                g = {'chapter': ch, 'lang': lang, 'reason': fx.get('en', reason), 'pairs': []}
                # a log may carry its own Turkish reason (the profile checks do)
                if fx.get('tr') or rtr.get(rkey(reason)) or c.get('reason_tr'):
                    g['reason_tr'] = fx.get('tr') or rtr.get(rkey(reason)) or c.get('reason_tr')
                groups.append(g)
            b, a = readable(fld, c.get('before', '')), readable(fld, c.get('after', ''))
            if b is not None and a is not None and (b or a) and b != a:
                a = '' if a.strip() in ('(removed)', '(deleted)') else a
                groups[gi[k]]['pairs'].append([b, a])
    missing_tr = sorted({g['reason'] for g in groups if g['reason'] and 'reason_tr' not in g})
    if rtr and missing_tr:
        problems.append(f'factcheck: {len(missing_tr)} reasons without a Turkish translation')
    stats['factcheck_corrections'] = fc_total
    stats['factcheck_chapters'] = len(fc_chapters)
    stats['factcheck_notes'] = fc_notes
    with open(D('factcheck', 'summary.json'), 'w', encoding='utf-8') as f:
        json.dump({'total': fc_total, 'notes': fc_notes, 'chapters': fc_chapters, 'groups': groups}, f, ensure_ascii=False, separators=(',', ':'))
    index = {'generated': datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%MZ'), 'chapters': chapters, 'stats': stats}
    with open(D('index.json'), 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, separators=(',', ':'))
    with open(D('sources', 'all.json'), 'w', encoding='utf-8') as f:
        json.dump({'sources': all_src, 'aliases': aliases, 'stats': stats}, f, ensure_ascii=False, separators=(',', ':'))
    print(json.dumps(stats, indent=1, ensure_ascii=False))
    print(f"{len(problems)} problems")
    for p in problems[:200]:
        print(' -', p)
    if strict and problems:
        sys.exit(1)


if __name__ == '__main__':
    main()
