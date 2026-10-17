#!/usr/bin/env python3
"""Prepare the site for publishing as a hosted page.

The host wraps the page in its own <!doctype>/<head>/<body> skeleton, so this writes
index.html's contents without those tags (title, meta and stylesheet links first), and
copies every file the page needs next to it (assets and data; not dev/, tools/ or docs/).
The web fonts are inlined into fonts.css as data URIs, so the page does not depend on the
host serving font files. The file list is split into batches small enough for one publish each.

Usage: python3 tools/publish_page.py <out-dir>
  -> <out-dir>/page.html, <out-dir>/<published files...>,
     <out-dir>/batches.json ([[{path, contentType?}, ...], ...])
"""
import base64, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist')
if os.path.isdir(out):
    shutil.rmtree(out)
os.makedirs(out)
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
head = re.search(r'<head>(.*?)</head>', html, re.S).group(1)
body = re.search(r'<body>(.*?)</body>', html, re.S).group(1)
# keep the title, description and stylesheets (the host supplies charset and viewport)
keep = [l.strip() for l in head.splitlines() if l.strip().startswith(('<title', '<meta name="description"', '<link'))]
keep = [re.sub(r'<title>.*?</title>', '<title>Second World War Chronicle</title>', l) for l in keep]
page = '\n'.join(keep) + '\n' + body.strip() + '\n'
open(os.path.join(out, 'page.html'), 'w', encoding='utf-8').write(page)

# build inputs the pages never load (the site reads data/sources/all.json, data/factcheck/
# summary.json and the generated indexes), and the licence and read-me texts, which go out
# together as one LICENSES.txt: the host allows at most 511 files in a version
def build_only(rel):
    if rel.startswith('data/sources/') and rel != 'data/sources/all.json':
        return True
    if rel.startswith('data/factcheck/') and rel != 'data/factcheck/summary.json':
        return True
    return rel.startswith('data/people/_')
LICENSE_FILES = []
def is_licence(rel):
    return rel.endswith('.txt') and ('LICENSE' in rel or rel.startswith('data/licenses/') or rel.endswith('heads/README.txt'))
TYPES = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.png': 'image/png'}
files = []
for top in ('assets', 'data'):
    for d, _, fs in os.walk(os.path.join(ROOT, top)):
        for f in sorted(fs):
            p = os.path.join(d, f)
            rel = os.path.relpath(p, ROOT)
            if f.startswith('.') or rel.endswith('.py') or rel.endswith('.woff2') or build_only(rel):
                continue
            if is_licence(rel):
                LICENSE_FILES.append(rel)
                continue
            dst = os.path.join(out, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if rel.endswith('.bin'):
                # the host serves no .bin files: the same bytes as base64 text (bust3d.js falls back to it)
                rel += '.b64.txt'
                dst += '.b64.txt'
                open(dst, 'w').write(base64.b64encode(open(p, 'rb').read()).decode())
                files.append({'path': rel, 'contentType': 'text/plain'})
                continue
            if rel == os.path.join('assets', 'css', 'fonts.css'):
                css = open(p, encoding='utf-8').read()

                def inline(m):
                    fp = os.path.normpath(os.path.join(os.path.dirname(p), m.group(1)))
                    return "url(data:font/woff2;base64,%s)" % base64.b64encode(open(fp, 'rb').read()).decode()

                css = re.sub(r"url\('([^']+\.woff2)'\)", inline, css)
                css = css.replace('see assets/fonts/LICENSE-*.txt', 'see LICENSES.txt')
                open(dst, 'w', encoding='utf-8').write(css)
            else:
                shutil.copyfile(p, dst)
            ext = os.path.splitext(f)[1].lower()
            files.append({'path': rel, 'contentType': TYPES[ext]} if ext in TYPES else {'path': rel})
with open(os.path.join(out, 'LICENSES.txt'), 'w', encoding='utf-8') as lf:
    lf.write('Licences of the third-party material in this site: fonts (SIL Open Font License), three.js (MIT),\n'
             'map data (world-atlas: ISC; historical-basemaps: GPL-3.0) and the MakeHuman meshes (CC0).\n')
    for rel in sorted(LICENSE_FILES):
        lf.write('\n\n' + '=' * 72 + '\n' + rel + '\n' + '=' * 72 + '\n\n')
        lf.write(open(os.path.join(ROOT, rel), encoding='utf-8').read())
files.append({'path': 'LICENSES.txt', 'contentType': 'text/plain'})
# the page's own code, styles and index first, then the chapters, films and pictures
first = lambda e: (0 if e['path'].startswith(('assets/js', 'assets/css', 'assets/film', 'assets/vendor')) or e['path'] == 'data/index.json' else 1, e['path'])
files.sort(key=first)
N = 240
batches = [files[i:i + N] for i in range(0, len(files), N)]
json.dump(batches, open(os.path.join(out, 'batches.json'), 'w'), indent=0)
size = sum(os.path.getsize(os.path.join(out, e['path'])) for e in files)
print(len(files), 'files in', len(batches), 'batches,', round(size / 1e6, 1), 'MB ->', out)
if len(files) + 1 > 511:
    print('WARNING: more than 511 files with the page; the host will refuse the last batch')
