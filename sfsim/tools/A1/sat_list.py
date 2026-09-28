"""List Satellogic EarthView regions (zone 10N) and their dates/files for the recon region list."""
import requests, re, json, threading, sys
import concurrent.futures as cf
B = 'https://satellogic-earthview.s3.us-west-2.amazonaws.com'
R = sys.argv[1]; OUT = sys.argv[2]
regs = open(R).read().split()
tl = threading.local()
def sess():
    if not hasattr(tl, 's'): tl.s = requests.Session()
    return tl.s
def lst(reg):
    for k in range(5):
        try:
            t = sess().get(f'{B}/?list-type=2&prefix=data/tif/zone%3D10N/region%3D{reg}/&max-keys=1000', timeout=60).text
            keys = re.findall(r'<Key>([^<]*)</Key>', t); sizes = re.findall(r'<Size>(\d+)</Size>', t)
            return reg, list(zip(keys, map(int, sizes)))
        except Exception:
            pass
    return reg, []
out = {}
with cf.ThreadPoolExecutor(32) as ex:
    for reg, ks in ex.map(lst, regs):
        out[reg] = ks
json.dump(out, open(OUT, 'w'))
print(len(out), sum(len(v) for v in out.values()))
