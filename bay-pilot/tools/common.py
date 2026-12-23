# Shared by every step: the game's flat metre grid (x east, z south, origin in San Francisco),
# the working folders, and the NAIP aerial photo catalogue.
import requests, json, os, time
for _d in('raw/img','raw/chm','out/img','out/bld','out/tree'): os.makedirs(_d,exist_ok=True)
LAT0,LON0=37.78,-122.42
MLAT,MLON=110992.3,88094.3
def xz2ll(x,z): return LAT0-z/MLAT, LON0+x/MLON
def ll2xz(lat,lon): return (lon-LON0)*MLON, -(lat-LAT0)*MLAT
_tok=None
def token():
    global _tok
    if _tok and time.time()-_tok[1]<1500: return _tok[0]
    r=requests.get("https://planetarycomputer.microsoft.com/api/sas/v1/token/naip",timeout=40); r.raise_for_status()
    _tok=(r.json()['token'],time.time()); return _tok[0]
def search(bbox,years):
    out=[];body={"collections":["naip"],"bbox":bbox,"limit":250,"datetime":f"{min(years)}-01-01T00:00:00Z/{max(years)}-12-31T00:00:00Z"}
    url="https://planetarycomputer.microsoft.com/api/stac/v1/search"
    while True:
        r=requests.post(url,json=body,timeout=60); r.raise_for_status(); d=r.json(); out+=d['features']
        nx=[l for l in d.get('links',[]) if l['rel']=='next']
        if not nx: break
        body=nx[0].get('body',body); url=nx[0]['href']
    return [(f['id'],f['properties']['datetime'][:4],f['assets']['image']['href'],f['bbox']) for f in out]
