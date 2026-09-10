#!/usr/bin/env python3
"""Apply two formula-free spreadsheet-GUI procedures for real in LibreOffice Calc (headless, via UNO) and record every step.
 Method B: Find & Replace with wildcards on a copy of column A  (*4.5G* -> 1, *5G* -> 2, clear leftovers)
 Method A: AutoFilter "contains 4.5G" -> write 1 into VISIBLE cells only; "contains 5G AND does not contain 4.5G" -> 2
Outputs: snapshots JSON + the two LibreOffice-saved xlsx files.
"""
import uno, subprocess, time, os, sys, json, tempfile, shutil
from com.sun.star.beans import PropertyValue
from com.sun.star.table import CellAddress, CellRangeAddress
from com.sun.star.sheet import TableFilterField2
HERE=os.path.dirname(os.path.abspath(__file__))
SRC=os.environ.get("SRC_XLSX", os.path.join(HERE, "..", "input", "4.5g_5g_tg_080726.xlsx"))
OUTDIR=os.environ.get("OUTDIR", os.path.join(HERE, "..", "output", "formulsuz_adimlar")); os.makedirs(OUTDIR, exist_ok=True)
N=400
def prop(n,v):
    p=PropertyValue(); p.Name=n; p.Value=v; return p
def const(name): return uno.getConstantByName(name)
CF_VALUE=const("com.sun.star.sheet.CellFlags.VALUE"); CF_STRING=const("com.sun.star.sheet.CellFlags.STRING"); CF_FORMULA=const("com.sun.star.sheet.CellFlags.FORMULA")
OP_CONTAINS=const("com.sun.star.sheet.FilterOperator2.CONTAINS"); OP_NOT_CONTAINS=const("com.sun.star.sheet.FilterOperator2.DOES_NOT_CONTAIN")
CONN_AND=uno.Enum("com.sun.star.sheet.FilterConnection","AND")

# ---------------------------------------------------------------- start LibreOffice
profile=tempfile.mkdtemp(prefix="lo_uno_")
env=os.environ.copy(); env["SAL_USE_VCLPLUGIN"]="svp"
PORT=2083
proc=subprocess.Popen(["soffice", f"-env:UserInstallation={uno.systemPathToFileUrl(profile)}", "--headless","--norestore","--nologo","--nodefault",
                       f"--accept=socket,host=127.0.0.1,port={PORT};urp;StarOffice.ComponentContext"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
local=uno.getComponentContext(); resolver=local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
ctx=None
for i in range(90):
    try: ctx=resolver.resolve(f"uno:socket,host=127.0.0.1,port={PORT};urp;StarOffice.ComponentContext"); break
    except Exception: time.sleep(1)
if ctx is None: print("could not connect"); sys.exit(1)
desktop=ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)

def open_copy(tag):
    p=os.path.join(OUTDIR,f"work_{tag}.xlsx"); shutil.copy(SRC,p)
    doc=desktop.loadComponentFromURL(uno.systemPathToFileUrl(p),"_blank",0,(prop("Hidden",True),))
    return doc, doc.Sheets.getByIndex(0)
def snapshot(sheet, col=1):
    out=[]
    for r in range(N):
        c=sheet.getCellByPosition(col,r); t=c.Type.value
        if t=="EMPTY": out.append(None)
        elif t=="VALUE": out.append(c.Value)
        elif t=="TEXT": out.append("T:"+c.String)
        else: out.append("F:"+c.Formula+"="+c.String)
    return out
def save_as(doc, path):
    doc.storeToURL(uno.systemPathToFileUrl(path),(prop("FilterName","Calc MS Excel 2007 XML"),))
result={}

# ================================================================ Method B: Find & Replace (Bul ve Değiştir)
doc,sheet=open_copy("bul_degistir")
steps={}
steps["0_kaynak"]=snapshot(sheet,0)
# step 1: copy column A to column B (Ctrl+C / Ctrl+V)
sheet.copyRange(CellAddress(0,1,0), CellRangeAddress(0,0,0,0,N-1))
steps["1_kopya"]=snapshot(sheet)
B=sheet.getCellRangeByPosition(1,0,1,N-1)
def replace_all(rng, pattern, repl):
    rd=rng.createReplaceDescriptor()
    rd.SearchRegularExpression=True      # Excel joker *x* karşılığı: .*x.*
    rd.SearchCaseSensitive=False
    rd.SearchString=pattern; rd.ReplaceString=repl
    return rng.replaceAll(rd)
n1=replace_all(B, r".*4\.5G.*", "1")      # Excel: Aranan *4.5G*  Yeni değer 1
steps["2_45G_to_1"]=snapshot(sheet)
n2=replace_all(B, r".*5G.*", "2")         # Excel: Aranan *5G*   Yeni değer 2
steps["3_5G_to_2"]=snapshot(sheet)
b1type=sheet.getCellByPosition(1,0).Type.value
# step 4: clear remaining TEXT cells  (Excel: F5 > Özel > Sabitler > Metin > Delete)
texts=B.queryContentCells(CF_STRING); ntext=texts.Count if hasattr(texts,"Count") else None
texts.clearContents(CF_STRING)
steps["4_metin_temiz"]=snapshot(sheet)
# step 5: clear the copied error cells (Excel: F5 > Özel > Sabitler > Hatalar > Delete). LibreOffice keeps a literal #N/A as a formula =#N/A
errs=B.queryContentCells(CF_FORMULA); nerr=errs.Count if hasattr(errs,"Count") else None
errs.clearContents(CF_FORMULA|CF_VALUE|CF_STRING)
steps["5_hata_temiz"]=snapshot(sheet)
final_B=snapshot(sheet)
save_as(doc, os.path.join(OUTDIR,"lo_bul_degistir.xlsx")); doc.close(True)
result["bul_degistir"]={"replaced_45G":n1,"replaced_5G":n2,"type_after_replace_B1":b1type,"text_cells_cleared":ntext,"error_cells_cleared":nerr,"steps":steps,"final":final_B}
print("Bul-Değiştir:", n1, "x 4.5G->1 |", n2, "x 5G->2 | B1 type after replace:", b1type, "| text cells cleared:", ntext, "| error cells cleared:", nerr)

# ================================================================ Method A: AutoFilter + write into visible cells only
doc,sheet=open_copy("filtre")
rngAB=sheet.getCellRangeByPosition(0,0,1,N-1)
def apply_filter(fields):
    fd=rngAB.createFilterDescriptor(True)
    fd.ContainsHeader=False          # veri başlıksız; LibreOffice buna izin verir (Excel'de başlık satırı eklenir)
    fd.IsCaseSensitive=False
    fd.FilterFields2=tuple(fields)
    rngAB.filter(fd)
def field(op, text, conn=None):
    f=TableFilterField2(); f.Field=0; f.Operator=op; f.IsNumeric=False; f.StringValue=text
    if conn is not None: f.Connection=conn
    return f
Bcol=sheet.getCellRangeByPosition(1,0,1,N-1)
def visible_rows():
    vis=Bcol.queryVisibleCells(); rows=[]
    for ra in vis.RangeAddresses:
        rows.extend(range(ra.StartRow, ra.EndRow+1))
    return sorted(rows)
def write_visible(val):   # Ctrl+Enter karşılığı: yalnızca görünen hücrelere yaz
    vis=Bcol.queryVisibleCells(); n=0
    for ra in vis.RangeAddresses:
        for r in range(ra.StartRow, ra.EndRow+1):
            sheet.getCellByPosition(1,r).Value=val; n+=1
    return n
fsteps={}
apply_filter([field(OP_CONTAINS,"4.5G")])
vis1=visible_rows(); fsteps["1_filtre_icerir_45G_gorunen_satirlar"]=vis1
w1=write_visible(1); fsteps["2_gorunenlere_1"]=snapshot(sheet)
apply_filter([field(OP_CONTAINS,"5G"), field(OP_NOT_CONTAINS,"4.5G",CONN_AND)])
vis2=visible_rows(); fsteps["3_filtre_icerir_5G_icermez_45G_gorunen_satirlar"]=vis2
w2=write_visible(2); fsteps["4_gorunenlere_2"]=snapshot(sheet)
apply_filter([])   # filtreyi temizle
final_A=snapshot(sheet)
save_as(doc, os.path.join(OUTDIR,"lo_filtre.xlsx")); doc.close(True)
result["filtre"]={"visible_after_filter1":len(vis1),"written_1":w1,"visible_after_filter2":len(vis2),"written_2":w2,"steps":fsteps,"final":final_A}
print("Filtre: görünen(4.5G)=",len(vis1),"yazılan 1=",w1,"| görünen(5G ve değil 4.5G)=",len(vis2),"yazılan 2=",w2)

try: desktop.terminate()
except Exception: pass
proc.wait(timeout=30)
json.dump(result, open(os.path.join(OUTDIR,"snapshots.json"),"w"), ensure_ascii=False)
# ---------------------------------------------------------------- compare with ground truth
sys.path.insert(0,HERE)
from gt import ground_truth
gt=ground_truth()
for name,fin in (("bul_degistir",final_B),("filtre",final_A)):
    bad=[(r+1,fin[r],gt[r+1]) for r in range(N) if (fin[r] if fin[r] not in ("",None) else None)!=gt[r+1]]
    import collections
    print(name, "mismatches vs ground truth:", len(bad), bad[:5], "| counts:", collections.Counter(fin))
