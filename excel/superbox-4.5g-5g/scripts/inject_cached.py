#!/usr/bin/env python3
"""Copy the computed values from a LibreOffice-recalculated copy into the openpyxl-written workbook as cached <v> values,
so previews / Protected View show numbers immediately while the file itself stays the openpyxl output (fullCalcOnLoad stays on).
Usage: inject_cached.py <openpyxl_file.xlsx> <recalculated_copy.xlsx> <output.xlsx>"""
import sys, zipfile, re, shutil, os, html
import openpyxl
from xml.sax.saxutils import escape
src, calc, out = sys.argv[1:4]
vals = openpyxl.load_workbook(calc, data_only=True)
form = openpyxl.load_workbook(src)  # to map sheet xml files -> sheet names
# map sheetN.xml -> title using workbook.xml + rels
z = zipfile.ZipFile(src)
wbxml = z.read("xl/workbook.xml").decode("utf8")
rels = z.read("xl/_rels/workbook.xml.rels").decode("utf8")
rid_target = dict(re.findall(r'<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"', rels))
rid_target.update({m[1]: m[0] for m in re.findall(r'<Relationship[^>]*Target="([^"]+)"[^>]*Id="([^"]+)"', rels)})
sheets = re.findall(r'<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"', wbxml)
path_to_title = {}
for name, rid in sheets:
    t = rid_target[rid].lstrip("/")
    if not t.startswith("xl/"): t = "xl/" + t
    path_to_title[t] = html.unescape(name)
cell_re = re.compile(r'<c r="([A-Z]+[0-9]+)"([^>]*)>(.*?)</c>', re.S)
def fmt(v):
    if v is None: return ('str', '')
    if isinstance(v, bool): return ('b', '1' if v else '0')
    if isinstance(v, (int, float)): return (None, repr(v) if isinstance(v, float) else str(v))
    if isinstance(v, str) and v.startswith('#') and v.upper() in ('#N/A','#VALUE!','#REF!','#DIV/0!','#NUM!','#NAME?','#NULL!'): return ('e', v)
    return ('str', escape(str(v)))
stats = {}
zout = zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED)
for item in z.infolist():
    data = z.read(item.filename)
    if item.filename in path_to_title:
        title = path_to_title[item.filename]; ws = vals[title]; n = 0
        xml = data.decode("utf8")
        def repl(m):
            global n
            coord, attrs, inner = m.group(1), m.group(2), m.group(3)
            if "<f>" not in inner and "<f " not in inner: return m.group(0)
            v = ws[coord].value
            t, text = fmt(v)
            attrs = re.sub(r'\s+t="[^"]*"', '', attrs)
            if t: attrs += f' t="{t}"'
            inner = re.sub(r'<v>.*?</v>|<v\s*/>', '', inner, flags=re.S)
            n += 1
            return f'<c r="{coord}"{attrs}>{inner}<v>{text}</v></c>'
        xml = cell_re.sub(repl, xml)
        stats[title] = n
        data = xml.encode("utf8")
    zout.writestr(item, data)
zout.close()
print("injected cached values:", stats)
