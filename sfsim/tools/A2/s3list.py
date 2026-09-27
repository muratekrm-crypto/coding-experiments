# List objects of the public Overture bucket (anonymous S3 ListObjectsV2 over HTTPS).
import sys, re, requests
B = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com"
def list_objects(prefix):
    out, token = [], None
    while True:
        params = {"list-type": "2", "prefix": prefix}
        if token: params["continuation-token"] = token
        t = requests.get(B + "/", params=params, timeout=60).text
        for m in re.finditer(r"<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>", t, re.S):
            out.append((m.group(1), int(m.group(2))))
        m = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", t)
        if not m: break
        token = m.group(1)
    return out
if __name__ == "__main__":
    objs = list_objects(sys.argv[1])
    print(len(objs), "objects", sum(s for _, s in objs) / 1e9, "GB")
    for k, s in objs[:int(sys.argv[2]) if len(sys.argv) > 2 else 5]:
        print(k, s)
