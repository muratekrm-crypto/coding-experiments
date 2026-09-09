import openpyxl, json, os
SRC=os.environ.get("SRC_XLSX", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "input", "4.5g_5g_tg_080726.xlsx"))
def ground_truth():
    wb=openpyxl.load_workbook(SRC); ws=wb.active
    out={}
    for r in range(1,ws.max_row+1):
        c=ws.cell(r,1)
        v=c.value
        if c.data_type=='e' or not isinstance(v,str): out[r]=None; continue
        u=v.upper()
        if "4.5G" in u: out[r]=1
        elif "5G" in u: out[r]=2
        else: out[r]=None
    return out
if __name__=="__main__":
    gt=ground_truth()
    import collections
    print(collections.Counter(gt.values()))
    json.dump(gt, open("gt.json","w"))
