import openpyxl, sys, os, json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from gt import ground_truth
from methods import METHODS, WRONG
gt=ground_truth()
path=sys.argv[1]
lay=json.load(open(os.path.join(os.path.dirname(os.path.abspath(path)),"layout.json")))
D0,LAST,S0,LAYOUT=lay["data0"],lay["last"],lay["stat0"],lay["layout"]
wb=openpyxl.load_workbook(path, data_only=True)
ok=True
ws=wb["Sheet1"]; bad=[r for r in range(1,401) if ws.cell(r,2).value!=gt[r]]; print("Sheet1 B mismatches:", len(bad)); ok&=not bad
wf=wb["Formüller"]
for m in METHODS:
    L=LAYOUT[m["id"]]
    exp=lambda r: (0 if (m["id"]=="F17" and gt[r] is None) else gt[r])
    bad=[(r,wf[f"{L}{D0+r-1}"].value,exp(r)) for r in range(1,401) if wf[f"{L}{D0+r-1}"].value!=exp(r)]
    stats=[wf[f"{L}{S0+k}"].value for k in range(4)]
    exp_stats=[103,158,139,'HAYIR' if m["id"]=="F17" else 'EVET']
    flag = "" if (not bad and stats==exp_stats) else "  <-- PROBLEM"
    ok&=not flag
    print(f"{m['id']:4s} col {L:3s} mismatches={len(bad):3d} stats={stats}{flag} {bad[:2]}")
# helper column sanity (C07): should hold '4.5G'/'5G'/blank
hl=openpyxl.utils.get_column_letter(openpyxl.utils.column_index_from_string(LAYOUT["C07"])-1)
vals=[wf[f"{hl}{D0+r-1}"].value for r in range(1,401)]
import collections; print("helper column", hl, collections.Counter(vals))
ok&= (collections.Counter(vals)=={"5G":158,"4.5G":103,None:139})
wt=wb["Tuzaklar"]
TD0=3; ts0=TD0+400+1
d=[wt.cell(ts0,j).value for j in range(3,3+len(WRONG))]; e=[wt.cell(ts0+1,j).value for j in range(3,3+len(WRONG))]
print("Tuzaklar diff counts:", d, "err counts:", e); ok&=(d==[103,18,9,9,9] and e==[0,9,9,9,0])
print("Tuzaklar B mismatches:", sum(1 for r in range(1,401) if wt.cell(r+2,2).value!=gt[r]))
print("Tablo LEN(E3):", wb["Tablo"]["F5"].value); ok&=wb["Tablo"]["F5"].value==3
wv=wb["Değerler"]; print("Değerler mismatches:", sum(1 for r in range(1,401) if (wv.cell(r+1,2).value or None)!=gt[r]))
print("sheet order:", wb.sheetnames); ok&=wb.sheetnames==['Sheet1','Açıklama','Formüller','Tuzaklar','Tablo','Formülsüz Yöntemler','Değerler']
print("ALL OK" if ok else "PROBLEMS FOUND")
