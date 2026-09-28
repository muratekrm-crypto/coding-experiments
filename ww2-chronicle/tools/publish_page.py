#!/usr/bin/env python3
"""Prepare the site for publishing as a hosted page.

The host wraps the page in its own <!doctype>/<head>/<body> skeleton, so this writes
index.html's contents without those tags (title, meta and stylesheet links first), and
lists every file the page needs next to it (assets and data; not dev/, tools/ or docs/).

Usage: python3 tools/publish_page.py <out-dir>
  -> <out-dir>/page.html, <out-dir>/files.json ({published path: source path}, split in batches)
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist')
os.makedirs(out, exist_ok=True)
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
head = re.search(r'<head>(.*?)</head>', html, re.S).group(1)
body = re.search(r'<body>(.*?)</body>', html, re.S).group(1)
# keep the title, description and stylesheets (the host supplies charset and viewport)
keep = [l.strip() for l in head.splitlines() if l.strip().startswith(('<title', '<meta name="description"', '<link'))]
keep = [re.sub(r'<title>.*?</title>', '<title>Second World War Chronicle</title>', l) for l in keep]
page = '\n'.join(keep) + '\n' + body.strip() + '\n'
open(os.path.join(out, 'page.html'), 'w', encoding='utf-8').write(page)
files = {}
for top in ('assets', 'data'):
    for d, _, fs in os.walk(os.path.join(ROOT, top)):
        for f in sorted(fs):
            p = os.path.join(d, f)
            rel = os.path.relpath(p, ROOT)
            if f.startswith('.') or rel.endswith('.py'):
                continue
            files[rel] = p
json.dump(files, open(os.path.join(out, 'files.json'), 'w'), indent=1)
size = sum(os.path.getsize(p) for p in files.values())
print(len(files), 'files,', round(size / 1e6, 1), 'MB ->', out)
