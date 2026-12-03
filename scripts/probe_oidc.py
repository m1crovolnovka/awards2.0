import json
import urllib.error
import urllib.request

url = "https://p01--awards2--jrk5phf8xmp4.code.run/api/auth/telegram/oidc"
body = json.dumps({"idToken": "invalid"}).encode()
req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
try:
    urllib.request.urlopen(req)
except urllib.error.HTTPError as e:
    print("status", e.code)
    print(e.read().decode())