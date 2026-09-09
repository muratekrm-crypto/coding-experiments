#!/usr/bin/env python3
"""Run every method against a fixed set of edge inputs and write edge_report.json used by build_workbook.py."""
import json, subprocess, sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from methods import METHODS, numbering
EDGES=[
 {"key":"25GB","input":"Superbox 25GB","expected":None},
 {"key":"5G_basta","input":"5G Superbox 100 GB","expected":2},
 {"key":"kucuk_harf","input":"superbox 5g evinde 500 gb","expected":2},
 {"key":"kucuk_harf_45","input":"superbox 4.5g 300 gb","expected":1},
 {"key":"ikisi_de","input":"Superbox 4.5G ve 5G","expected":1},
 {"key":"bosluklu","input":"  Superbox 5G Evinde 1 TB  ","expected":2},
 {"key":"5_G","input":"Superbox 5 G","expected":None},
 {"key":"yeni_ad","input":"Superbox 5G Yeni Paket 750 GB","expected":2},
 {"key":"virgul","input":"SB 4,5G","expected":1},
 {"key":"bitisik","input":"Superbox5G 500GB","expected":2},
 {"key":"hata","input":"#N/A","expected":None},
 {"key":"bos","input":"","expected":None},
]
json.dump([{"input":e["input"],"expected":e["expected"]} for e in EDGES], open(os.path.join(HERE,"edge_cases_all.json"),"w"))
cands=[{"name":m["id"],"formula":m.get("verify_formula",m["formula"])} for m in METHODS]
json.dump(cands, open(os.path.join(HERE,"all_methods.json"),"w"))
out=subprocess.run([sys.executable, os.path.join(HERE,"verify_formula.py"), "--json", os.path.join(HERE,"all_methods.json"), "--edge", os.path.join(HERE,"edge_cases_all.json")], capture_output=True, text=True)
rep=json.loads(out.stdout)
num=numbering()
result={"edges":EDGES, "methods":{}}
for m in METHODS:
    v=rep[m["id"]]
    real=[s for s in v["lo_mismatch_samples"] if s["row"]<=400]
    # need full mismatch list, not samples: recompute from count for real rows -> samples capped at 5; treat lo_mismatch_count - edge fails
    edge_got={}
    for s in v["lo_mismatch_samples"]:
        if s["row"]>400: edge_got[EDGES[s["row"]-401]["key"]]=s["got"]
    result["methods"][m["id"]]={"num":num[m["id"]],"lo_status":v["lo_status"],"lo_mismatch_count":v["lo_mismatch_count"],"edge_fail":edge_got,"real_fail_samples":real[:3]}
json.dump(result, open(os.path.join(HERE,"edge_report.json"),"w"), ensure_ascii=False, indent=1)
for mid,r in result["methods"].items():
    print(f"{r['num']:2d} {mid:4s} {r['lo_status']:4s} n={r['lo_mismatch_count']:3d} edge_fail={r['edge_fail']}")
