#!/usr/bin/env python3
"""Check character profiles in data/people/ against the brief (docs/people-brief.md).

Usage: python3 tools/people-check.py [id ...]   (default: every profile)
Prints one line per profile with its English word count, and every problem found.
Exit status 1 if any profile has a problem.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, 'data', 'people')
CHAPTERS = ['prologue', 'epilogue'] + ['%d-%02d' % (y, m) for y in range(1939, 1946) for m in range(1, 13)
                                       if (y, m) >= (1939, 9) and (y, m) <= (1945, 9)]
CAMPS = {'allies', 'axis', 'neutral', 'prewar'}
TYPES = {'book', 'memoir', 'document', 'speech', 'article', 'web', 'archive'}
LANG_KEYS = ['name', 'fullName', 'role', 'nation', 'bornPlace', 'diedPlace', 'deathNote', 'summary', 'facts',
             'sections', 'war', 'quotes', 'debates', 'historians', 'legacy', 'didYouKnow']
DATE = re.compile(r'^\d{4}-\d{2}-\d{2}$')


def words(s):
    return len(re.findall(r"[\w’'-]+", s))


def check(path):
    errs = []
    try:
        p = json.load(open(path, encoding='utf-8'))
    except Exception as e:
        return [f'invalid JSON: {e}'], 0
    pid = os.path.basename(path)[:-5]
    if p.get('id') != pid:
        errs.append(f'id {p.get("id")!r} does not match the file name')
    if p.get('camp') not in CAMPS:
        errs.append(f'camp {p.get("camp")!r} not one of {sorted(CAMPS)}')
    for k in ('born', 'died'):
        # a bare year where the exact day is unknown (Atatürk's birth)
        if not DATE.match(str(p.get(k, ''))) and not re.match(r'^\d{4}$', str(p.get(k, ''))):
            errs.append(f'{k} {p.get(k)!r} is not YYYY-MM-DD (or YYYY)')
    months = p.get('months') or []
    for m in months:
        if m not in CHAPTERS:
            errs.append(f'months: {m!r} is not a chapter id')
    src = p.get('sources') or []
    ids = [s.get('id') for s in src]
    if len(set(ids)) != len(ids):
        errs.append('sources: duplicate ids')
    for s in src:
        if s.get('type') not in TYPES:
            errs.append(f'source {s.get("id")}: type {s.get("type")!r}')
        if not s.get('title'):
            errs.append(f'source {s.get("id")}: no title')
        if s.get('checked') and not s.get('url'):
            errs.append(f'source {s.get("id")}: checked but no url')
    for L in ('en', 'tr'):
        c = p.get(L)
        if not isinstance(c, dict):
            errs.append(f'no {L} object')
            continue
        for k in LANG_KEYS:
            if k not in c:
                errs.append(f'{L}: missing {k}')
        for w in c.get('war') or []:
            if w.get('month') not in months:
                errs.append(f'{L} war {w.get("date")}: month {w.get("month")!r} not in months')
            if not DATE.match(str(w.get('date', ''))[:10]) and not re.match(r'^\d{4}-\d{2}$', str(w.get('date', ''))):
                errs.append(f'{L} war: bad date {w.get("date")!r}')
        for q in c.get('quotes') or []:
            for sid in q.get('sourceIds') or []:
                if sid not in ids:
                    errs.append(f'{L} quote {q.get("text", "")[:30]!r}: unknown source {sid}')
            if not q.get('sourceIds'):
                errs.append(f'{L} quote {q.get("text", "")[:30]!r}: no source')
        for s in c.get('sections') or []:
            if not s.get('heading') or not s.get('paragraphs'):
                errs.append(f'{L}: a section without heading or paragraphs')
    en, tr = p.get('en') or {}, p.get('tr') or {}
    for k in ('facts', 'sections', 'war', 'quotes', 'debates', 'historians', 'legacy', 'didYouKnow'):
        a, b = en.get(k) or [], tr.get(k) or []
        if len(a) != len(b):
            errs.append(f'{k}: {len(a)} in en, {len(b)} in tr')
    for i, (a, b) in enumerate(zip(en.get('sections') or [], tr.get('sections') or [])):
        if len(a.get('paragraphs') or []) != len(b.get('paragraphs') or []):
            errs.append(f'section {i}: {len(a.get("paragraphs") or [])} paragraphs in en, {len(b.get("paragraphs") or [])} in tr')
    for i, (a, b) in enumerate(zip(en.get('war') or [], tr.get('war') or [])):
        if a.get('date') != b.get('date') or a.get('month') != b.get('month'):
            errs.append(f'war {i}: date/month differ between en and tr')
    n = sum(words(x) for s in en.get('sections') or [] for x in s.get('paragraphs') or [])
    return errs, n


def main():
    want = sys.argv[1:]
    files = sorted(f for f in os.listdir(DIR) if f.endswith('.json') and not f.startswith('_') and f != 'index.json') if os.path.isdir(DIR) else []
    if want:
        files = [w + '.json' for w in want]
    bad = 0
    for f in files:
        errs, n = check(os.path.join(DIR, f))
        print(f'{f[:-5]:14s} {n:6d} words  {"OK" if not errs else str(len(errs)) + " problem(s)"}')
        for e in errs[:40]:
            print('    - ' + e)
        bad += bool(errs)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
