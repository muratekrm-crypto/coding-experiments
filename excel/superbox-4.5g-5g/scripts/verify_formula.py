#!/usr/bin/env python3
"""
Verify Excel formulas for the Superbox 4.5G/5G coding task against the ground truth.

Usage:
  python3 verify_formula.py '<formula>' ['<formula>' ...]        # formulas use {r} for the row number, data is in column A (rows 1..400)
  python3 verify_formula.py --json cands.json                     # [{"name": "...", "formula": "..."}, ...]
  ... [--edge edge.json]   # optional: extra test rows appended after row 400: [{"input": "text or number", "expected": 1|2|null}, ...]
                           # "input" may be "#N/A" to test a real error cell; "" for an empty cell.
Interpretation: LibreOffice (lo_*) is the primary engine. HyperFormula (hf_*) is a second opinion and lacks LOOKUP, TEXTBEFORE,
LET, REGEXTEST: an hf FAIL with an lo PASS usually means HF lacks a function, not that the formula is wrong.

Formulas must be in Excel en-US / internal syntax (comma separators, English function names).
Post-2007 functions need the _xlfn. prefix (e.g. _xlfn.IFS, _xlfn.SWITCH, _xlfn.LET, _xlfn.TEXTBEFORE, _xlfn.XLOOKUP).
Helper sheets available in the test workbook:
  Tablo!$A$2:$B$30   -> full service name (col A) to code (col B), only for names that contain 4.5G or 5G
  Tablo!$E$2:$F$3    -> keyword table: E2="4.5G" F2=1 ; E3=" 5G" F3=2
  Anahtar!$A$2:$B$3  -> same keyword table on its own sheet
Ground truth: contains "4.5G" -> 1 ; else contains "5G" -> 2 ; else (incl. 'N/A' text and #N/A error cells) -> blank ("" / None).
Output: JSON report per formula with LibreOffice (LO) and HyperFormula (HF) results.
"""
import openpyxl, json, subprocess, sys, os, uuid, collections
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gt import ground_truth, SRC
RECALC=os.environ.get("RECALC_PY", "recalc.py")   # LibreOffice recalculation helper (xlsx skill script)
HF_DIR=os.environ.get("HF_DIR", os.path.join(HERE,"hf"))   # folder where `npm install hyperformula` was run

EDGES=[]
def load_cands(argv):
    global EDGES
    argv=list(argv)
    if "--edge" in argv:
        i=argv.index("--edge"); EDGES=json.load(open(argv[i+1])); del argv[i:i+2]
    if argv and argv[0]=="--json":
        data=json.load(open(argv[1]))
        return [(d.get("name",f"F{i+1}"), d["formula"]) for i,d in enumerate(data)]
    return [(f"F{i+1}", f) for i,f in enumerate(argv)]
def nrows(): return 400+len(EDGES)
def full_gt():
    gt=ground_truth()
    for i,e in enumerate(EDGES): gt[401+i]=e.get("expected")
    return gt

def build(path, cands):
    wb=openpyxl.load_workbook(SRC); ws=wb.active
    for i,e in enumerate(EDGES):
        c=ws.cell(401+i,1); v=e.get("input")
        if v in (None,""): c.value=None
        else: c.value=v
    for j,(n,f) in enumerate(cands, start=2):
        for r in range(1, nrows()+1):
            ws.cell(r,j).value = f.replace("{r}", str(r))
    t=wb.create_sheet("Tablo"); t["A1"]="Hizmet"; t["B1"]="Kod"
    distinct=sorted({ws.cell(r,1).value for r in range(1,401) if ws.cell(r,1).data_type!='e'})
    row=2
    for d in distinct:
        u=d.upper(); code = 1 if "4.5G" in u else (2 if "5G" in u else None)
        if code is None: continue
        t.cell(row,1).value=d; t.cell(row,2).value=code; row+=1
    t["E1"]="Anahtar kelime"; t["F1"]="Kod"; t["E2"]="4.5G"; t["F2"]=1; t["E3"]=" 5G"; t["F3"]=2   # same layout as the deliverable's Tablo sheet
    k=wb.create_sheet("Anahtar"); k["A1"]="Anahtar"; k["B1"]="Kod"; k["A2"]="4.5G"; k["B2"]=1; k["A3"]=" 5G"; k["B3"]=2
    wb.save(path)

def lo_check(path, cands, gt):
    out=subprocess.run([sys.executable, RECALC, path, "180"], capture_output=True, text=True)
    try: rep=json.loads(out.stdout)
    except Exception: rep={"error": out.stdout[-300:]+out.stderr[-300:]}
    if "error" in rep:
        return {n: {"lo_status":"RECALC_FAILED","detail":rep["error"]} for n,_ in cands}
    wb=openpyxl.load_workbook(path, data_only=True); ws=wb.active
    wbf=openpyxl.load_workbook(path); wsf=wbf.active
    res={}
    for j,(n,f) in enumerate(cands, start=2):
        bad=[]; errs=collections.Counter()
        for r in range(1,nrows()+1):
            v=ws.cell(r,j).value; exp=gt[r]
            if isinstance(v,str) and v.startswith("#"): errs[v]+=1
            if v!=exp: bad.append({"row":r,"input":ws.cell(r,1).value,"got":v,"expected":exp})
        stored=wsf.cell(1,j).value
        lowercased = any(ch.islower() for ch in stored.split('"')[0]) if stored else False
        res[n]={"lo_status":"PASS" if not bad else "FAIL","lo_mismatch_count":len(bad),"lo_error_values":dict(errs),
                "lo_mismatch_samples":bad[:40],"stored_formula_after_recalc":stored,
                "note":"lowercased function name => LibreOffice could not parse it (unsupported function)" if lowercased else ""}
    return res

def hf_check(cands, gt):
    """Second, independent engine: HyperFormula (node). Errors in A are entered as =NA()."""
    wb=openpyxl.load_workbook(SRC); ws=wb.active
    colA=[]
    for r in range(1,401):
        c=ws.cell(r,1); colA.append("=NA()" if c.data_type=='e' else c.value)
    for e in EDGES:
        v=e.get("input"); colA.append("=NA()" if v=="#N/A" else (None if v in (None,"") else v))
    payload={"colA":colA,"formulas":[f.replace("_xlfn.","") for _,f in cands]}
    js=r"""
const {HyperFormula}=require('hyperformula');
const p=JSON.parse(require('fs').readFileSync(0,'utf8'));
const rows=p.colA.map((a,i)=>[a, ...p.formulas.map(f=>f.split('{r}').join(String(i+1)))]);
// helper sheets
const tablo=[["Hizmet","Kod"]]; const seen=new Set();
for (const a of p.colA){ if(typeof a!=='string'||a.startsWith('=')) continue; const u=a.toUpperCase(); const code=u.includes('4.5G')?1:(u.includes('5G')?2:null); if(code&&!seen.has(a)){seen.add(a); tablo.push([a,code]);} }
while(tablo.length<31) tablo.push([null,null]);
tablo[0].push(null,null,"Anahtar kelime","Kod"); tablo[1].push(null,null,"4.5G",1); tablo[2].push(null,null," 5G",2);
const hf=HyperFormula.buildFromSheets({Sheet1:rows, Tablo:tablo, Anahtar:[["Anahtar","Kod"],["4.5G",1],[" 5G",2]]},{licenseKey:'gpl-v3'});
const vals=hf.getSheetValues(hf.getSheetId('Sheet1'));
const out=p.formulas.map((f,j)=>vals.map(row=>{const v=row[j+1]; return (v&&typeof v==='object'&&v.type)? '#'+v.type : v;}));
console.log(JSON.stringify(out));
"""
    try:
        out=subprocess.run(["node","-e",js],input=json.dumps(payload),capture_output=True,text=True,cwd=HF_DIR,timeout=120)
        if out.returncode!=0: return {n:{"hf_status":"HF_ERROR","detail":out.stderr[-300:]} for n,_ in cands}
        cols=json.loads(out.stdout)
    except Exception as e:
        return {n:{"hf_status":"HF_ERROR","detail":str(e)} for n,_ in cands}
    res={}
    for (n,f),col in zip(cands,cols):
        bad=[]; errs=collections.Counter()
        for r in range(1,nrows()+1):
            v=col[r-1]; exp=gt[r]
            if v=="" : v=None
            if isinstance(v,str) and v.startswith("#"): errs[v]+=1
            if v!=exp: bad.append({"row":r,"got":v,"expected":exp})
        res[n]={"hf_status":"PASS" if not bad else "FAIL","hf_mismatch_count":len(bad),"hf_error_values":dict(errs),"hf_mismatch_samples":bad[:3]}
    return res

def main():
    cands=load_cands(sys.argv[1:])
    if not cands: print(__doc__); sys.exit(1)
    gt=full_gt()
    path=os.path.join(HERE, f"verify_{uuid.uuid4().hex[:8]}.xlsx")
    build(path,cands)
    lo=lo_check(path,cands,gt); hf=hf_check(cands,gt)
    report={n:{"formula":f, **lo.get(n,{}), **hf.get(n,{})} for n,f in cands}
    print(json.dumps(report, ensure_ascii=False, indent=1))
    try: os.remove(path)
    except OSError: pass
if __name__=="__main__": main()
