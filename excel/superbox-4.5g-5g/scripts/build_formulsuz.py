#!/usr/bin/env python3
"""Build the FORMULA-FREE deliverable: original data + code values in B, plus step snapshots recorded from a real
LibreOffice Calc run (Find & Replace and AutoFilter methods), plain-value checks and code listings. No cell contains a formula."""
import openpyxl, json, os, sys, textwrap, collections
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import content_formulsuz as C
SRC=os.environ.get("SRC_XLSX", os.path.join(HERE, "..", "input", "4.5g_5g_tg_080726.xlsx"))
SNAP=os.environ.get("SNAP_JSON", os.path.join(HERE, "..", "output", "formulsuz_adimlar", "snapshots.json"))
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(HERE, "..", "output", "Superbox_4.5G_5G_Formulsuz.xlsx")
N=400
FONT="Calibri"
F=lambda **k: Font(name=FONT, size=k.pop("size",11), **k)
HEAD=PatternFill("solid", start_color="DDEBF7", end_color="DDEBF7")
OK=PatternFill("solid", start_color="E2EFDA", end_color="E2EFDA")
NOTE=PatternFill("solid", start_color="FFF2CC", end_color="FFF2CC")
GREY=PatternFill("solid", start_color="EDEDED", end_color="EDEDED")
thin=Side(style="thin", color="BFBFBF"); BORDER=Border(left=thin,right=thin,top=thin,bottom=thin)
CENTER=Alignment(horizontal="center", vertical="center")

snap=json.load(open(SNAP))
finalB=snap["bul_degistir"]["final"]; finalA=snap["filtre"]["final"]
assert finalA==finalB, "the two methods must agree"
def val(x):
    """snapshot entry -> cell value ; 'T:..' text, 'F:..' error formula, float number"""
    if x is None or x=="": return None
    if isinstance(x,(int,float)): return int(x) if float(x).is_integer() else x
    if x.startswith("T:"): return x[2:]
    if x.startswith("F:"): return "#N/A"
    return x
def put(ws,r,c,x,center=False,fill=None,bold=False,italic=False,color=None,mono=False,border=False):
    cell=ws.cell(r,c); v=val(x) if not isinstance(x,str) or x.startswith(("T:","F:")) else x
    cell.value=v
    if v=="#N/A": cell.data_type='e'
    elif isinstance(v,str) and v.startswith("="): cell.data_type='s'
    cell.font=Font(name="Consolas",size=10) if mono else F(bold=bold,italic=italic,color=color)
    if center: cell.alignment=CENTER
    if fill: cell.fill=fill
    if border: cell.border=BORDER
    return cell
def wrap(t,w=112): return textwrap.wrap(t,w,break_long_words=False,break_on_hyphens=False) or [""]

wb=openpyxl.load_workbook(SRC)
ws=wb["Sheet1"]
data=[(ws.cell(r,1).value, ws.cell(r,1).data_type=='e') for r in range(1,N+1)]
# ---------------------------------------------------------------- Sheet1: values only
for r in range(1,N+1):
    v=val(finalB[r-1])
    if v is not None:
        c=ws.cell(r,2,v); c.alignment=CENTER; c.font=F()
ws.column_dimensions["B"].width=7

# ---------------------------------------------------------------- Nasıl Yaptım (steps)
wsN=wb.create_sheet("Nasıl Yaptım")
wsN.column_dimensions["A"].width=4; wsN.column_dimensions["B"].width=118
row=1
put(wsN,row,2,C.TITLE,bold=True); wsN.cell(row,2).font=F(bold=True,size=14); row+=2
import math
def para_cell(ws,r,c,text,width_chars=112,fill=None,bold=False,italic=False,color=None):
    """one paragraph in ONE wrapped cell, with an explicit row height so Excel shows all lines"""
    cell=put(ws,r,c,text,fill=fill,bold=bold,italic=italic,color=color)
    cell.alignment=Alignment(wrap_text=True,vertical="top")
    lines=sum(max(1,math.ceil(len(seg)/width_chars)) for seg in text.split("\n"))
    ws.row_dimensions[r].height=15*lines+2
    return cell
def section(heading, paragraphs):
    global row
    put(wsN,row,2,heading,bold=True,fill=HEAD); wsN.cell(row,2).font=F(bold=True,size=12); row+=1
    for p in paragraphs:
        if isinstance(p,tuple) and p[0]=="bullets":
            for b in p[1]: para_cell(wsN,row,2,"• "+b); row+=1
        elif isinstance(p,tuple) and p[0]=="steps":
            for i,s in enumerate(p[1],start=1): para_cell(wsN,row,2,f"{i}. "+s); row+=1
        elif isinstance(p,tuple) and p[0]=="note":
            para_cell(wsN,row,2,p[1],fill=NOTE); row+=1
        elif isinstance(p,tuple) and p[0]=="code":
            for ln in p[1].strip("\n").split("\n"): put(wsN,row,2,ln,mono=True); row+=1
        else:
            para_cell(wsN,row,2,p); row+=1
    row+=1
for h,ps in C.SECTIONS: section(h,ps)
wsN.sheet_view.showGridLines=False

# ---------------------------------------------------------------- Bul-Değiştir Adımları (recorded snapshots)
wsB=wb.create_sheet("Bul-Değiştir Adımları")
sb=snap["bul_degistir"]["steps"]
cols=[("Hizmet (A sütunu)",sb["0_kaynak"]),("Adım 1) A'yı B'ye kopyala",sb["1_kopya"]),("Adım 3) Aranan *4.5G* → 1",sb["2_45G_to_1"]),
      ("Adım 4) Aranan *5G* → 2",sb["3_5G_to_2"]),("Adım 5) Özel Git > Sabitler > Metin → Sil",sb["4_metin_temiz"]),("Adım 6) Özel Git > Sabitler > Hatalar → Sil (SONUÇ)",sb["5_hata_temiz"])]
widths=[36,30,26,26,30,32]
for j,((h,_),w) in enumerate(zip(cols,widths),start=1):
    wsB.column_dimensions[openpyxl.utils.get_column_letter(j)].width=w
    c=put(wsB,1,j,h,bold=True,fill=HEAD,border=True); c.alignment=Alignment(wrap_text=True,vertical="center",horizontal="center")
wsB.row_dimensions[1].height=32
put(wsB,2,1,"Her sütun bir adımdan sonra B sütununun halidir (değer olarak kaydedildi, formül yok). Adım numaraları \"Nasıl Yaptım\" B) bölümündeki numaralardır; 2. adım (Ctrl+H seçenekleri) hücreleri değiştirmez. Yeşil hücre = o adımda değişen hücre.",italic=True,color="595959")
for j,(h,col) in enumerate(cols,start=1):
    for r in range(N):
        v=col[r]
        c=put(wsB,3+r,j,v if v is not None else None, center=(j>1))
        if j>=3 and val(v) in (1,2) and (j==3 and val(cols[j-2][1][r])!=val(v) or j==4 and val(cols[j-2][1][r])!=val(v)): c.fill=OK
wsB.freeze_panes="B3"
r0=3+N+1
cnt_b=collections.Counter(val(x) for x in sb["5_hata_temiz"])
put(wsB,r0,1,"Adım sonunda değişen hücre sayıları (değer):",bold=True,fill=HEAD)
put(wsB,r0+1,1,"Adım 3: 103 hücre 1 oldu"); put(wsB,r0+2,1,"Adım 4: 158 hücre 2 oldu"); put(wsB,r0+3,1,f"Adım 5: {sum(1 for x in sb['3_5G_to_2'] if isinstance(x,str) and x.startswith('T:'))} metin hücresi silindi")
put(wsB,r0+4,1,f"Adım 6: {sum(1 for x in sb['4_metin_temiz'] if isinstance(x,str) and x.startswith('F:'))} hata hücresi silindi"); put(wsB,r0+5,1,f"Sonuç: {cnt_b[1]} tane 1, {cnt_b[2]} tane 2, {cnt_b[None]} boş")

# ---------------------------------------------------------------- Filtre Adımları
wsF=wb.create_sheet("Filtre Adımları")
sf=snap["filtre"]["steps"]
vis1=set(sf["1_filtre_icerir_45G_gorunen_satirlar"]); vis2=set(sf["3_filtre_icerir_5G_icermez_45G_gorunen_satirlar"])
heads=["Hizmet (A sütunu)","Adım 3) Filtre: İçerir 4.5G (görünen satır)","Adım 5) Görünenlere 1 yazıldı (Ctrl+Enter)","Adım 6) Filtre: İçerir 5G VE İçermez 4.5G (görünen satır)","Adım 7) Görünenlere 2 yazıldı (Ctrl+Enter) = SONUÇ"]
for j,(h,w) in enumerate(zip(heads,[36,30,30,36,32]),start=1):
    wsF.column_dimensions[openpyxl.utils.get_column_letter(j)].width=w
    c=put(wsF,1,j,h,bold=True,fill=HEAD,border=True); c.alignment=Alignment(wrap_text=True,vertical="center",horizontal="center")
wsF.row_dimensions[1].height=32
put(wsF,2,1,"✓ = o filtrede satır görünür kaldı; gri hücre = o filtrede satır gizliydi, Ctrl+Enter ona yazmadı. Adım numaraları \"Nasıl Yaptım\" A) bölümündeki numaralardır.",italic=True,color="595959")
for r in range(N):
    put(wsF,3+r,1,sb["0_kaynak"][r])
    put(wsF,3+r,2,"✓" if r in vis1 else None, center=True, fill=None if r in vis1 else GREY)
    put(wsF,3+r,3,sf["2_gorunenlere_1"][r], center=True)
    put(wsF,3+r,4,"✓" if r in vis2 else None, center=True, fill=None if r in vis2 else GREY)
    put(wsF,3+r,5,sf["4_gorunenlere_2"][r], center=True)
wsF.freeze_panes="B3"
r0=3+N+1
put(wsF,r0,1,"Sayılar (değer):",bold=True,fill=HEAD)
put(wsF,r0+1,1,f"1. filtrede (Adım 3) görünen satır: {len(vis1)} → Adım 5'te {len(vis1)} hücreye 1 yazıldı")
put(wsF,r0+2,1,f"2. filtrede (Adım 6) görünen satır: {len(vis2)} → Adım 7'de {len(vis2)} hücreye 2 yazıldı")
put(wsF,r0+3,1,f"Hiçbir filtrede görünmeyen: {N-len(vis1)-len(vis2)} satır boş kaldı")

# ---------------------------------------------------------------- Kontrol (values only)
wsK=wb.create_sheet("Kontrol")
wsK.column_dimensions["A"].width=46; wsK.column_dimensions["B"].width=28; wsK.column_dimensions["C"].width=70
cnt=collections.Counter(val(x) for x in finalB)
rows=[("Kaç tane 1",cnt[1]),("Kaç tane 2",cnt[2]),("Boş",cnt[None]),("Toplam satır",N),
      ("Bul-Değiştir sonucu = Filtre sonucu mu?","EVET (400/400 hücre aynı)")]
put(wsK,1,1,"Kontrol (bu sayfada da formül yok; sayılar değer olarak yazıldı)",bold=True,fill=HEAD); put(wsK,1,2,"",fill=HEAD); put(wsK,1,3,"",fill=HEAD)
for i,(k,v) in enumerate(rows,start=2):
    put(wsK,i,1,k,bold=True,border=True); c=put(wsK,i,2,v,center=True,border=True)
put(wsK,8,1,"Kendi Excel'inde doğrulamak istersen (formülle, ayrı bir hücrede):",italic=True,color="595959")
put(wsK,9,1,"Ayrı bir hücreye başına = koyarak yazabilirsin:  EĞERSAY(Sheet1!B:B;1) → 103   EĞERSAY(Sheet1!B:B;2) → 158   BAĞ_DEĞ_SAY(Sheet1!B:B) → 261",italic=True,color="595959")
put(wsK,11,1,"Hangi hizmet adına ne yazıldı:",bold=True,fill=HEAD); put(wsK,11,2,"Adet",bold=True,fill=HEAD,center=True); put(wsK,11,3,"Kod / neden",bold=True,fill=HEAD)
names=collections.Counter(("#YOK (hata hücresi)" if e else v) for v,e in data)
code_by_name={}
for r,(v,e) in enumerate(data):
    code_by_name.setdefault("#YOK (hata hücresi)" if e else v, val(finalB[r]))
items=sorted(names.items(), key=lambda kv:({1:0,2:1}.get(code_by_name[kv[0]],2), -kv[1], kv[0]))
for i,(nm,cn) in enumerate(items,start=12):
    put(wsK,i,1,nm,border=True); put(wsK,i,2,cn,center=True,border=True)
    code=code_by_name[nm]
    why = "1 (adında 4.5G geçiyor)" if code==1 else ("2 (adında 5G geçiyor)" if code==2 else ("boş (hata hücresi)" if nm.startswith("#YOK") else ("boş (hizmet bilgisi yok)" if nm=="N/A" else "boş (adında 4.5G/5G geçmiyor; ekibe sorulacak)")))
    put(wsK,i,3,why,border=True)

# ---------------------------------------------------------------- Kodlar
wsC=wb.create_sheet("Kodlar")
wsC.column_dimensions["A"].width=4; wsC.column_dimensions["B"].width=120
r=1
put(wsC,r,2,"Formül olmadan aynı işi yapan kodlar (isteğe bağlı; hepsi hücreye formül yazmaz, değer yazar)",bold=True); wsC.cell(r,2).font=F(bold=True,size=14); r+=2
for title, intro, code, note in C.CODES:
    put(wsC,r,2,title,bold=True,fill=HEAD); wsC.cell(r,2).font=F(bold=True,size=12); r+=1
    para_cell(wsC,r,2,intro); r+=1
    for ln in code.strip("\n").split("\n"): put(wsC,r,2,ln,mono=True); r+=1
    if note:
        para_cell(wsC,r,2,"Not: "+note,fill=NOTE); r+=1
    r+=1
wsC.sheet_view.showGridLines=False

wb._sheets=[wb[n] for n in ["Sheet1","Nasıl Yaptım","Bul-Değiştir Adımları","Filtre Adımları","Kontrol","Kodlar"]]
wb.active=0
wb.save(OUT)
# ---------------------------------------------------------------- verify: no formulas anywhere, values match
wb2=openpyxl.load_workbook(OUT)
nform=sum(1 for w in wb2.worksheets for row_ in w.iter_rows() for c in row_ if c.data_type=='f' or (isinstance(c.value,str) and c.value.startswith("=") and c.data_type!='s'))
from gt import ground_truth
gt=ground_truth(); s1=wb2["Sheet1"]
bad=[r for r in range(1,N+1) if s1.cell(r,2).value!=gt[r]]
print("saved", OUT, "| formula cells:", nform, "| Sheet1 B mismatches:", len(bad), "| counts:", dict(cnt))
