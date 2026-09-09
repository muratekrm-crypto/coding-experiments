#!/usr/bin/env python3
"""Build the deliverable workbook: original data + code column + method / trap / table / no-formula / notes sheets."""
import openpyxl, sys, os, collections, textwrap, json, re
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from methods import METHODS, WRONG, CATS, numbering
from trformula import to_turkish
import content_tr as C

SRC=os.environ.get("SRC_XLSX", os.path.join(HERE, "..", "input", "4.5g_5g_tg_080726.xlsx"))
OUT=sys.argv[1] if len(sys.argv)>1 else "out/Superbox_4.5G_5G_Kodlama.xlsx"
N=400
NUM=numbering()
def fmt(text):
    """Replace {#ID} placeholders with method numbers."""
    return re.sub(r"\{#([A-Za-z0-9_]+)\}", lambda m: str(NUM.get(m.group(1), "?")), text)

FONT="Calibri"   # the source file uses Calibri 11 -> match its convention
F=lambda **k: Font(name=FONT, size=k.pop("size",11), **k)
HEAD_FILL=PatternFill("solid", start_color="DDEBF7", end_color="DDEBF7")
OK_FILL=PatternFill("solid", start_color="E2EFDA", end_color="E2EFDA")
BAD_FILL=PatternFill("solid", start_color="FFC7CE", end_color="FFC7CE")
NOTE_FILL=PatternFill("solid", start_color="FFF2CC", end_color="FFF2CC")
CAT_FILLS={"temel":"BDD7EE","kisa":"C6E0B4","joker":"FFE699","konum":"F8CBAD","dizi":"D9D2E9","tablo":"DBDBDB"}
thin=Side(style="thin", color="BFBFBF"); BORDER=Border(left=thin,right=thin,top=thin,bottom=thin)
CENTER=Alignment(horizontal="center", vertical="center")
WRAP=Alignment(wrap_text=True, vertical="top")

wb=openpyxl.load_workbook(SRC)
ws=wb["Sheet1"]
data=[]   # (value, is_error)
for r in range(1,N+1):
    c=ws.cell(r,1); data.append((c.value, c.data_type=='e'))

def code_of(v,is_err):
    if is_err or not isinstance(v,str): return None
    u=v.upper()
    return 1 if "4.5G" in u else (2 if "5G" in u else None)

def write_data_col(sheet, start_row, col=1):
    for i,(v,is_err) in enumerate(data):
        c=sheet.cell(start_row+i,col); c.value=v
        if is_err: c.data_type='e'
        c.font=F()

def text_cell(sheet,row,col,text,bold=False,fill=None,italic=False,color=None,wrap=False,size=11):
    c=sheet.cell(row,col); c.value=text
    if isinstance(text,str) and text.startswith("="): c.data_type='s'   # keep formula text as text
    c.font=F(bold=bold,italic=italic,color=color,size=size)
    if fill: c.fill=fill
    if wrap: c.alignment=WRAP
    return c
def wrap_lines(text, width=110):
    return textwrap.wrap(text, width=width, break_long_words=False, break_on_hyphens=False) or [""]

# ---------------------------------------------------------------- Sheet1: the actual answer
MAIN=METHODS[0]
for r in range(1,N+1):
    c=ws.cell(r,2); c.value=MAIN["formula"].replace("{r}",str(r)); c.alignment=CENTER; c.font=F()
ws.column_dimensions["B"].width=7

# ---------------------------------------------------------------- Açıklama (notes) sheet
wsN=wb.create_sheet("Açıklama")
wsN.column_dimensions["A"].width=4; wsN.column_dimensions["B"].width=118
row=1
def write_sections(sections):
    global row
    for heading, paragraphs in sections:
        text_cell(wsN,row,2,fmt(heading),bold=True,fill=HEAD_FILL,size=12); row+=1
        for p in paragraphs:
            if isinstance(p,tuple) and p[0]=="bullets":
                for b in p[1]:
                    ls=wrap_lines(fmt(b),105)
                    text_cell(wsN,row,2,"• "+ls[0]); row+=1
                    for extra in ls[1:]: text_cell(wsN,row,2,"   "+extra); row+=1
            elif isinstance(p,tuple) and p[0]=="note":
                for ln in wrap_lines(fmt(p[1])): text_cell(wsN,row,2,ln,fill=NOTE_FILL); row+=1
            elif isinstance(p,tuple) and p[0]=="code":
                for ln in p[1].strip("\n").split("\n"):
                    c=text_cell(wsN,row,2,ln); c.font=Font(name="Consolas",size=10); row+=1
            else:
                for ln in wrap_lines(fmt(p)): text_cell(wsN,row,2,ln); row+=1
        row+=1

text_cell(wsN,row,2,C.TITLE,bold=True,size=14); row+=2
write_sections(C.SECTIONS)

# distinct value table
text_cell(wsN,row,2,"Verideki farklı hizmet adları ve verilen kod",bold=True,fill=HEAD_FILL,size=12); row+=1
cnt=collections.Counter(("#YOK (gerçek hata hücresi)" if e else v) for v,e in data)
for j,h in enumerate(["Hizmet adı","Adet","Kod","Neden"],start=2):
    c=text_cell(wsN,row,j,h,bold=True,fill=HEAD_FILL); c.border=BORDER
row+=1
def reason(v,e):
    if e: return "Hata hücresi; formüller boş bırakır"
    code=code_of(v,e)
    if code==1: return 'Adında "4.5G" geçiyor'
    if code==2: return 'Adında "5G" geçiyor'
    if v=="N/A": return "Hizmet bilgisi yok"
    return "Adında 4.5G/5G geçmiyor -> belirsiz, ekibe sorulmalı"
items=sorted(cnt.items(), key=lambda kv:( {1:0,2:1}.get(code_of(kv[0],kv[0].startswith("#YOK")),2), -kv[1], kv[0]))
for name,c_ in items:
    is_err=name.startswith("#YOK"); code=None if is_err else code_of(name,False)
    for j,v in enumerate([name,c_, code if code else "(boş)", reason(name,is_err)],start=2):
        c=wsN.cell(row,j,v); c.font=F(); c.border=BORDER
        if j in (3,4): c.alignment=CENTER
    row+=1
wsN.column_dimensions["C"].width=8; wsN.column_dimensions["D"].width=8; wsN.column_dimensions["E"].width=52
row+=1

# method catalogue
text_cell(wsN,row,2,f"Formül yöntemleri ({len(METHODS)} yöntem; hepsi Formüller sayfasında yan yana ve 400 satırda aynı sonucu veriyor)",bold=True,fill=HEAD_FILL,size=12); row+=1
for ln in wrap_lines("Türkçe satırlar Türkçe Excel'de görünen/yazılan hali, İngilizce satırlar dosyanın içinde kayıtlı hali. Dizi sabitlerinde ({...}) yatay ayraç burada \\ , satır ayracı ; olarak yazıldı; Excel bölge ayarına göre bu ikisi yer değiştirebilir. Emin olmak için Formüller sayfasında ilgili hücreye tıkla ve formül çubuğundaki yazımı kopyala."): text_cell(wsN,row,2,ln); row+=1
row+=1
for cat_key,cat_title in CATS:
    text_cell(wsN,row,2,cat_title,bold=True,fill=PatternFill("solid",start_color=CAT_FILLS[cat_key],end_color=CAT_FILLS[cat_key]),size=11); row+=1
    for m in [m for m in METHODS if m["cat"]==cat_key]:
        n=NUM[m["id"]]
        text_cell(wsN,row,2,f"{n}) {fmt(m['header'])}",bold=True); row+=1
        if "helper" in m:
            text_cell(wsN,row,2,"Yardımcı sütun (Türkçe):  "+to_turkish(m["helper"]["formula"].replace("{r}","1"))); row+=1
            text_cell(wsN,row,2,"Yardımcı sütun (İngilizce):  "+m["helper"]["formula"].replace("{r}","1").replace("_xlfn.",""),italic=True,color="595959"); row+=1
            text_cell(wsN,row,2,"Kod sütunu (Türkçe):  "+to_turkish(m["formula"].replace("{h}","B1"))); row+=1
            text_cell(wsN,row,2,"Kod sütunu (İngilizce):  "+m["formula"].replace("{h}","B1"),italic=True,color="595959"); row+=1
        else:
            text_cell(wsN,row,2,"Türkçe Excel:  "+to_turkish(m["formula"].replace("{r}","1"))); row+=1
            text_cell(wsN,row,2,"İngilizce Excel:  "+m["formula"].replace("{r}","1").replace("_xlfn.",""),italic=True,color="595959"); row+=1
        text_cell(wsN,row,2,"Sürüm: "+m["version"]); row+=1
        for ln in wrap_lines("Nasıl çalışır: "+fmt(m["how"])): text_cell(wsN,row,2,ln); row+=1
        if m.get("note"):
            for ln in wrap_lines("Not: "+fmt(m["note"])): text_cell(wsN,row,2,ln,fill=NOTE_FILL); row+=1
        row+=1

# edge-case section generated from edge_report.json
try:
    ER=json.load(open(os.path.join(HERE,"edge_report.json")))
except FileNotFoundError:
    ER=None
if ER:
    def nums_where(key, pred):
        out=[]
        for mid,r in ER["methods"].items():
            if key in r["edge_fail"] and pred(r["edge_fail"][key]): out.append(r["num"])
        return sorted(out)
    def fmt_nums(ns): return ", ".join(str(n) for n in ns) if ns else "hiçbiri"
    plain5g=nums_where("25GB", lambda g: g==2)
    table_ids={m["id"] for m in METHODS if m["cat"]=="tablo"}
    table_nums=sorted(ER["methods"][i]["num"] for i in table_ids)
    start5g=[n for n in nums_where("5G_basta", lambda g: g in (None,0)) if n not in table_nums]
    bitisik=[n for n in nums_where("bitisik", lambda g: g in (None,0)) if n not in table_nums]
    virgul2=nums_where("virgul", lambda g: g==2)
    lower=sorted(set(nums_where("kucuk_harf", lambda g: g in (None,0)))|set(nums_where("kucuk_harf_45", lambda g: g in (None,0))))
    lower_wrong=sorted(set(nums_where("kucuk_harf", lambda g: g not in (None,0)))|set(nums_where("kucuk_harf_45", lambda g: g not in (None,0))))
    both=[(ER["methods"][mid]["num"], ER["methods"][mid]["edge_fail"]["ikisi_de"]) for mid in ER["methods"] if "ikisi_de" in ER["methods"][mid]["edge_fail"]]
    both.sort()
    spaces=nums_where("bosluklu", lambda g: g in (None,0))
    newname=nums_where("yeni_ad", lambda g: g in (None,0))
    fiveg_space=nums_where("5_G", lambda g: g not in (None,0))
    zero_method=[r["num"] for mid,r in ER["methods"].items() if mid=="F17"]
    bullets=[
      f'Düz "5G" arayan yöntemler ({fmt_nums(plain5g)}) "Superbox 25GB" gibi bir metni de 2 yapar, çünkü "25GB" içinde "5G" geçer. Boşluklu " 5G" arayan ya da tabloya bakan yöntemler yapmaz. Bu veride böyle bir ad yok.',
      f'Boşluklu " 5G" arayan yöntemler ({fmt_nums(start5g)}) hücre doğrudan "5G ..." ile başlıyorsa ya da "Superbox5G" gibi bitişik yazılmışsa yakalamaz (başında boşluk yok). Bu veride böyle bir satır yok.',
      f'"SB 4,5G" gibi virgüllü bir yazım gelirse "4.5G" bulunmaz; düz "5G" arayan yöntemler ({fmt_nums(virgul2)}) ona 2 yazar, diğerleri boş bırakır. Anahtar kelimelere "4,5G" eklenerek çözülür.',
      f'Büyük/küçük harfe duyarlı yöntemler ({fmt_nums(lower)}) "superbox 5g" gibi küçük harfli bir yazımı boş bırakır (BUL, YERİNEKOY, ÖZDEŞ)' + (f'; {fmt_nums(lower_wrong)}. yöntem ise küçük harfli "4.5g"yi silemediği için ona 2 yazar' if lower_wrong else '') + '. MBUL, EĞERSAY ve KAÇINCI harfe duyarlı değildir; gerekirse hücre BÜYÜKHARF(A1) ile sarılır.',
      'Hem "4.5G" hem "5G" geçen bir ad olursa yöntemler ayrışır: ' + "; ".join(f"{n}. yöntem {('boş' if g in (None,'') else g)}" for n,g in both) + '; diğerleri 1 yazar (önce 4.5G). Bu veride böyle bir ad yok.',
      f'Tam ad eşleştiren tablo yöntemleri ({fmt_nums(sorted(set(spaces)|set(newname)|set(table_nums)))}) baştaki/sondaki boşluklara ve tabloda olmayan yeni adlara takılır; karşılığında her adın kodu tek tek kontrol edilebilir.',
      f'{fmt_nums(zero_method)}. yöntem boş yerine 0 yazar; bu bilinçli bir fark.',
    ]
    if fiveg_space: bullets.append(f'"Superbox 5 G" (boşluklu) yazımını {fmt_nums(fiveg_space)}. yöntemler 5G sayar; diğerleri boş bırakır.')
    else: bullets.append('"Superbox 5 G" gibi boşlukla ayrılmış yazımı hiçbir yöntem 5G saymaz; böyle bir yazım gelirse anahtar kelimelere eklenmeli.')
    write_sections([("Formüller ne zaman farklı davranır? (sınır durumları)", [
        f"400 satırda {len(METHODS)} yöntem de aynı sonucu veriyor. Aşağıdaki denemeler gerçek veride olmayan, ama ileride gelebilecek yazımlar için yapıldı:",
        ("bullets", bullets)])])

write_sections(C.TAIL_SECTIONS)
wsN.sheet_view.showGridLines=False

# ---------------------------------------------------------------- Formüller sheet
wsF=wb.create_sheet("Formüller")
CAT_ROW, HDR_ROW, FTXT_ROW, DATA0 = 1, 2, 3, 4
last=DATA0+N-1
wsF.column_dimensions["A"].width=38
text_cell(wsF,HDR_ROW,1,"Hizmet",bold=True,fill=HEAD_FILL).border=BORDER
text_cell(wsF,FTXT_ROW,1,"Türkçe formül (metin) →",italic=True,color="595959")
write_data_col(wsF,DATA0)
layout={}   # method id -> code column letter (for automated checks)
col=2
cat_spans=collections.OrderedDict()
for m in METHODS:
    n=NUM[m["id"]]
    cols=[]
    if "helper" in m:
        L=get_column_letter(col); cols.append(L)
        wsF.column_dimensions[L].width=15
        h=text_cell(wsF,HDR_ROW,col,f"{n}a) {m['helper']['header']}",bold=True,fill=HEAD_FILL,wrap=True); h.border=BORDER
        text_cell(wsF,FTXT_ROW,col,to_turkish(m["helper"]["formula"].replace("A{r}",f"A{DATA0}")),italic=True,color="595959")
        for i in range(N):
            r=DATA0+i; c=wsF.cell(r,col); c.value=m["helper"]["formula"].replace("{r}",str(r)); c.alignment=CENTER; c.font=F()
        helper_L=L; col+=1
    L=get_column_letter(col); cols.append(L)
    wsF.column_dimensions[L].width=15
    h=text_cell(wsF,HDR_ROW,col,f"{n}) {fmt(m['header'])}",bold=True,fill=HEAD_FILL,wrap=True); h.border=BORDER
    shown=m["formula"].replace("A{r}",f"A{DATA0}").replace("{h}",f"{helper_L}{DATA0}" if "helper" in m else "")
    text_cell(wsF,FTXT_ROW,col,to_turkish(shown),italic=True,color="595959")
    for i in range(N):
        r=DATA0+i; c=wsF.cell(r,col)
        c.value=m["formula"].replace("{r}",str(r)).replace("{h}",f"{helper_L}{r}" if "helper" in m else "")
        c.alignment=CENTER; c.font=F()
    layout[m["id"]]=L
    cat_spans.setdefault(m["cat"],[]).extend(cols)
    col+=1
ncols=col-1
for cat_key,cols in cat_spans.items():
    title=dict(CATS)[cat_key]
    first,lastc=cols[0],cols[-1]
    wsF.merge_cells(f"{first}{CAT_ROW}:{lastc}{CAT_ROW}")
    c=wsF[f"{first}{CAT_ROW}"]; c.value=title; c.font=F(bold=True); c.alignment=CENTER
    c.fill=PatternFill("solid",start_color=CAT_FILLS[cat_key],end_color=CAT_FILLS[cat_key])
wsF.row_dimensions[HDR_ROW].height=92
wsF.freeze_panes=f"B{DATA0}"
stat0=last+2
labels=[("Kaç tane 1", lambda L: f"=COUNTIF({L}{DATA0}:{L}{last},1)"),
        ("Kaç tane 2", lambda L: f"=COUNTIF({L}{DATA0}:{L}{last},2)"),
        ("Boş / diğer", lambda L: f"=ROWS({L}{DATA0}:{L}{last})-COUNTIF({L}{DATA0}:{L}{last},1)-COUNTIF({L}{DATA0}:{L}{last},2)"),
        ("1. yöntemle birebir aynı mı?", lambda L: f'=IF(SUMPRODUCT(--({L}{DATA0}:{L}{last}<>$B${DATA0}:$B${last}))=0,"EVET","HAYIR")')]
text_cell(wsF,stat0-1,1,"KONTROL",bold=True,fill=OK_FILL)
for k,(lab,fn) in enumerate(labels):
    text_cell(wsF,stat0+k,1,lab,bold=True,fill=OK_FILL).border=BORDER
    for mid,L in layout.items():
        c=wsF[f"{L}{stat0+k}"]; c.value=fn(L); c.alignment=CENTER; c.font=F(bold=(k==3)); c.fill=OK_FILL; c.border=BORDER
text_cell(wsF,stat0+len(labels)+1,1,fmt("Beklenen: 103 tane 1, 158 tane 2, 139 boş. {#F17}. yöntem boş yerine 0 yazdığı için \"aynı mı\" satırında HAYIR görünür; bu bilinçli bir fark. {#C07}a sütunu yardımcı sütundur (kelime), kodu {#C07}) sütunu verir."),italic=True,color="595959")
text_cell(wsF,stat0+len(labels)+2,1,f"Satır {DATA0}-{last}: 400 hizmet. Her sütun aynı sonucu farklı bir formülle üretir; formülü görmek için hücreye tıkla, 3. satırda Türkçe yazımı var.",italic=True,color="595959")
json.dump({"data0":DATA0,"last":last,"stat0":stat0,"layout":layout}, open(os.path.join(os.path.dirname(os.path.abspath(OUT)),"layout.json"),"w"))

# ---------------------------------------------------------------- Tuzaklar sheet
wsT=wb.create_sheet("Tuzaklar")
TD0=3; tlast=TD0+N-1
wsT.column_dimensions["A"].width=38; wsT.column_dimensions["B"].width=10
text_cell(wsT,1,1,"Hizmet",bold=True,fill=HEAD_FILL).border=BORDER
h=text_cell(wsT,1,2,"Doğru (1. yöntem)",bold=True,fill=OK_FILL,wrap=True); h.border=BORDER
text_cell(wsT,2,2,to_turkish(MAIN["formula"].replace("A{r}",f"A{TD0}")),italic=True,color="595959")
write_data_col(wsT,TD0)
for i in range(N):
    r=TD0+i; c=wsT.cell(r,2); c.value=MAIN["formula"].replace("{r}",str(r)); c.alignment=CENTER; c.font=F()
for j,w in enumerate(WRONG,start=3):
    L=get_column_letter(j); wsT.column_dimensions[L].width=17
    h=text_cell(wsT,1,j,w["header"],bold=True,fill=BAD_FILL,wrap=True); h.border=BORDER
    text_cell(wsT,2,j,to_turkish(w["formula"].replace("A{r}",f"A{TD0}")),italic=True,color="595959")
    for i in range(N):
        r=TD0+i; c=wsT.cell(r,j); c.value=w["formula"].replace("{r}",str(r)); c.alignment=CENTER; c.font=F()
wsT.row_dimensions[1].height=45
wsT.freeze_panes=f"C{TD0}"
lastL=get_column_letter(2+len(WRONG))
wsT.conditional_formatting.add(f"C{TD0}:{lastL}{tlast}", FormulaRule(formula=[f"IFERROR(C{TD0}<>$B{TD0},TRUE)"], fill=BAD_FILL, font=Font(color="9C0006")))
ts0=tlast+2
text_cell(wsT,ts0,1,"Doğru sütundan farklı satır sayısı",bold=True,fill=HEAD_FILL).border=BORDER
text_cell(wsT,ts0+1,1,"...bunların kaçı hata (#YOK)",bold=True,fill=HEAD_FILL).border=BORDER
for j in range(3,3+len(WRONG)):
    L=get_column_letter(j)
    c=wsT.cell(ts0,j); c.value=f'=SUMPRODUCT(--(IFERROR({L}{TD0}:{L}{tlast},"hata")<>$B${TD0}:$B${tlast}))'; c.alignment=CENTER; c.font=F(bold=True); c.border=BORDER
    c=wsT.cell(ts0+1,j); c.value=f"=SUMPRODUCT(--ISERROR({L}{TD0}:{L}{tlast}))"; c.alignment=CENTER; c.font=F(); c.border=BORDER
r0=ts0+3
text_cell(wsT,r0,1,"Neden yanlış?",bold=True,fill=HEAD_FILL); r0+=1
for w in WRONG:
    text_cell(wsT,r0,1,w["header"],bold=True); r0+=1
    for ln in textwrap.wrap(fmt(w["why"]),140,break_long_words=False): text_cell(wsT,r0,1,ln); r0+=1
    r0+=1
text_cell(wsT,r0,1,"Kırmızı hücreler: doğru sütundan farklı olan (yanlış kod veya hata) satırlar.",italic=True,color="595959")

# ---------------------------------------------------------------- Tablo sheet (mapping tables)
wsM=wb.create_sheet("Tablo")
for L,wd in (("A",40),("B",8),("C",14),("D",3),("E",16),("F",8),("G",100),("H",3),("I",40),("J",8),("K",62)): wsM.column_dimensions[L].width=wd
for j,hh in enumerate(["Hizmet adı (tam eşleşme)","Kod","Teknoloji"],start=1):
    c=text_cell(wsM,1,j,hh,bold=True,fill=HEAD_FILL); c.border=BORDER
distinct=sorted({v for v,e in data if not e})
mapped=[(v,code_of(v,False)) for v in distinct if code_of(v,False)]
mapped.sort(key=lambda x:(x[1],x[0]))
r=2
for v,code in mapped:
    wsM.cell(r,1,v).font=F(); c=wsM.cell(r,2,code); c.font=F(); c.alignment=CENTER
    wsM.cell(r,3,"4.5G" if code==1 else "5G").font=F()
    for j in (1,2,3): wsM.cell(r,j).border=BORDER
    r+=1
for k in range(3):
    for j in (1,2,3): wsM.cell(r+k,j).border=BORDER
tablo_note_rows=(r+3,r+4)   # written later in column I, below the ambiguous list (outside the A2:B100 lookup range)
for j,hh in enumerate(["Anahtar kelime","Kod","Not"],start=5):
    c=text_cell(wsM,1,j,hh,bold=True,fill=HEAD_FILL); c.border=BORDER
wsM.cell(2,5,"4.5G").font=F(); wsM.cell(2,6,1).font=F(); wsM.cell(2,7,fmt("{#F12}. yöntem bu iki satırı kullanır (E2:F3).")).font=F()
wsM.cell(3,5," 5G").font=F(); wsM.cell(3,6,2).font=F(); wsM.cell(3,7,'Başında BOŞLUK var: "4.5G" içindeki ".5G" ile karışmasın diye. Silinirse bütün 4.5G satırları da 2 olur.').font=F()
for rr in (2,3):
    for j in (5,6,7): wsM.cell(rr,j).border=BORDER
    wsM.cell(rr,6).alignment=CENTER
text_cell(wsM,5,5,"=UZUNLUK(E3)",italic=True,color="595959"); c=wsM.cell(5,6); c.value="=LEN(E3)"; c.font=F(); c.alignment=CENTER
text_cell(wsM,5,7,"← E3'ün uzunluğu 3 çıkıyor (boşluk + 5 + G): boşluğun orada olduğunun kanıtı",italic=True,color="595959")
for j,hh in enumerate(["Kodu belirsiz olanlar","Adet","Neden"],start=9):
    c=text_cell(wsM,1,j,hh,bold=True,fill=NOTE_FILL); c.border=BORDER
cnt_all=collections.Counter(v for v,e in data if not e)
unclear=[v for v in distinct if not code_of(v,False)]; unclear.sort(key=lambda v:-cnt_all[v])
r=2
for v in unclear:
    wsM.cell(r,9,v).font=F(); c=wsM.cell(r,10,cnt_all[v]); c.font=F(); c.alignment=CENTER
    wsM.cell(r,11,"Hizmet bilgisi yok" if v=="N/A" else "Adında 4.5G/5G geçmiyor; kodu ekibe sor").font=F()
    for j in (9,10,11): wsM.cell(r,j).border=BORDER
    r+=1
wsM.cell(r,9,"#YOK (hata hücresi)").font=F(); c=wsM.cell(r,10,sum(1 for v,e in data if e)); c.font=F(); c.alignment=CENTER
wsM.cell(r,11,"Gerçek #YOK hatası; formüller boş bırakıyor").font=F()
for j in (9,10,11): wsM.cell(r,j).border=BORDER
text_cell(wsM,r+2,9,"Bu liste bilerek tablo aralığının (A:B) dışında: aralıkta kodu boş bir ad olsaydı DÜŞEYARA boş yerine 0 döndürürdü.",italic=True,color="595959")
text_cell(wsM,r+3,9,fmt("Soldaki tablo yöntemleri ({#F11}, {#C04}, {#K02}) A2:B100 aralığına bakar; yeni bir hizmet + kodu oraya eklenince formüle dokunmadan çalışır."),italic=True,color="595959")
text_cell(wsM,r+4,9,"Belirsiz bir hizmete kod vermek istersen buradaki adı sol tabloya taşıyıp kodunu yaz.",italic=True,color="595959")

# ---------------------------------------------------------------- Formülsüz Yöntemler sheet
wsX=wb.create_sheet("Formülsüz Yöntemler")
wsX.column_dimensions["A"].width=4; wsX.column_dimensions["B"].width=120
r=1
text_cell(wsX,r,2,"Formül kullanmadan 1 / 2 yazdırma yolları",bold=True,size=14); r+=1
for ln in wrap_lines(C.NO_FORMULA_INTRO,112): text_cell(wsX,r,2,ln,italic=True,color="595959"); r+=1
r+=1
for heading, steps, caveat, code in C.NO_FORMULA:
    text_cell(wsX,r,2,fmt(heading),bold=True,fill=HEAD_FILL,size=12); r+=1
    for s in steps:
        ls=textwrap.wrap(fmt(s),112,break_long_words=False)
        text_cell(wsX,r,2,ls[0]); r+=1
        for extra in ls[1:]: text_cell(wsX,r,2,"    "+extra); r+=1
    if code:
        for ln in code.strip("\n").split("\n"):
            c=text_cell(wsX,r,2,ln); c.font=Font(name="Consolas",size=10); r+=1
    if caveat:
        for ln in textwrap.wrap("Dikkat: "+fmt(caveat),112,break_long_words=False): text_cell(wsX,r,2,ln,fill=NOTE_FILL); r+=1
    r+=1
wsX.sheet_view.showGridLines=False

# ---------------------------------------------------------------- Değerler sheet (plain values, no formulas)
wsV=wb.create_sheet("Değerler")
wsV.column_dimensions["A"].width=38; wsV.column_dimensions["B"].width=8; wsV.column_dimensions["D"].width=90
text_cell(wsV,1,1,"Hizmet",bold=True,fill=HEAD_FILL).border=BORDER
text_cell(wsV,1,2,"Kod",bold=True,fill=HEAD_FILL).border=BORDER
text_cell(wsV,1,4,"Bu sayfada hiç formül yok: Filtre, Bul ve Değiştir, Power Query, VBA veya Python ile üretilen sonuç böyle görünür (sadece değerler).",italic=True,color="595959")
text_cell(wsV,2,4,"Formüllü sütunları da değere çevirmek için: sütunu kopyala -> sağ tık -> Yapıştırma Seçenekleri -> Değerler (123).",italic=True,color="595959")
write_data_col(wsV,2)
for i,(v,e) in enumerate(data):
    code=code_of(v,e)
    if code: c=wsV.cell(2+i,2,code); c.alignment=CENTER; c.font=F()
wsV.freeze_panes="A2"

ORDER=["Sheet1","Açıklama","Formüller","Tuzaklar","Tablo","Formülsüz Yöntemler","Değerler"]
wb._sheets=[wb[n] for n in ORDER]
wb.active=0
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
wb.save(OUT)
print("saved", OUT, wb.sheetnames, "| method columns:", ncols-1)
