"""Asks App Store Connect what happened to Venze's recent builds (processing, ready, invalid) and its TestFlight state.
Reads the key from ASC_KEY_ID / ASC_ISSUER_ID / ASC_KEY_P8. Prints nothing secret."""
import json, os, sys, time, urllib.request, urllib.parse
import jwt  # PyJWT

BUNDLE = "com.venze.app"
key_id, issuer, p8 = os.environ["ASC_KEY_ID"], os.environ["ASC_ISSUER_ID"], os.environ["ASC_KEY_P8"]
token = jwt.encode({"iss": issuer, "iat": int(time.time()), "exp": int(time.time()) + 1200, "aud": "appstoreconnect-v1"},
                   p8, algorithm="ES256", headers={"kid": key_id, "typ": "JWT"})

def get(path, **q):
    url = "https://api.appstoreconnect.apple.com" + path + ("?" + urllib.parse.urlencode(q) if q else "")
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        print("HTTP", e.code, path, e.read().decode()[:600]); sys.exit(1)

apps = get("/v1/apps", **{"filter[bundleId]": BUNDLE})["data"]
if not apps:
    print(f"No app with bundle ID {BUNDLE} in this account. Apps this key can see:")
    for a in get("/v1/apps", limit=50)["data"]: print(" -", a["attributes"]["name"], a["attributes"]["bundleId"])
    sys.exit(0)
app = apps[0]
print("App:", app["attributes"]["name"], app["attributes"]["bundleId"], "id", app["id"], "sku", app["attributes"].get("sku"))
builds = get("/v1/builds", **{"filter[app]": app["id"], "sort": "-uploadedDate", "limit": 10, "include": "buildBetaDetail,preReleaseVersion"})
beta = {x["id"]: x["attributes"] for x in builds.get("included", []) if x["type"] == "buildBetaDetails"}
pre = {x["id"]: x["attributes"].get("version") for x in builds.get("included", []) if x["type"] == "preReleaseVersions"}
if not builds["data"]: print("No builds yet (an upload still being received doesn't show here for a few minutes).")
for b in builds["data"]:
    a = b["attributes"]
    bd = beta.get((b["relationships"].get("buildBetaDetail", {}).get("data") or {}).get("id"), {})
    pv = pre.get((b["relationships"].get("preReleaseVersion", {}).get("data") or {}).get("id"))
    print(f"Build {pv} ({a.get('version')}): processing={a.get('processingState')} uploaded={a.get('uploadedDate')} "
          f"expired={a.get('expired')} internalTesting={bd.get('internalBuildState')} externalTesting={bd.get('externalBuildState')}")
groups = get("/v1/betaGroups", **{"filter[app]": app["id"]})["data"]
print("TestFlight groups:", ", ".join(f"{g['attributes']['name']} (internal={g['attributes'].get('isInternalGroup')})" for g in groups) or "none yet")
