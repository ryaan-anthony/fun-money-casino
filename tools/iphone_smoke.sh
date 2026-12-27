#!/bin/bash
# Installs the app on a virtual iPhone, opens it, closes it, opens it again, and saves pictures to shots/
set -euo pipefail; mkdir -p shots; APP=ios/App/build/Build/Products/Release-iphonesimulator/App.app; ID=com.funmoney.casino
D=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')][-1])")
pip3 install --quiet --break-system-packages pillow 2>/dev/null || pip3 install --quiet pillow
cat > /tmp/look.py <<'P' # is the lobby's yellow sign on the screen? also puts a small copy of the picture in the build log
import sys,io,base64
from PIL import Image
f=sys.argv[1];im=Image.open(f).convert('RGB');s=im.resize((120,260));px=[s.getpixel((x,y)) for x in range(120) for y in range(260)]
sun=sum(r>225 and 180<g<235 and b<110 for r,g,b in px)/len(px)
if sun>.03 or len(sys.argv)>2:
    im.thumbnail((300,660));b=io.BytesIO();im.save(b,'JPEG',quality=60);print('PICTURE',f.split('/')[-1],base64.b64encode(b.getvalue()).decode())
sys.exit(0 if sun>.03 else 1)
P
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b >/dev/null; xcrun simctl install "$D" "$APP"
for n in 1-open 2-reopened; do
  PID=; for i in 1 2 3 4 5 6; do PID=$(xcrun simctl launch "$D" $ID | awk '{print $2}') && [ -n "$PID" ] && break; echo "slow simulator, trying again"; sleep 30; done
  ok=; for i in $(seq 1 30); do sleep 10; xcrun simctl io "$D" screenshot shots/$n.png 2>/dev/null; python3 /tmp/look.py shots/$n.png && ok=1 && break; done
  if [ -z "$ok" ]; then python3 /tmp/look.py shots/$n.png show || true; xcrun simctl spawn "$D" log show --last 6m --style compact --predicate 'process == "App"' | grep -v -i "network\|boringssl" | tail -60; echo "FAIL: the lobby did not appear"; exit 1; fi
  kill -0 "$PID" || { echo "FAIL: the app closed by itself"; exit 1; }
  [ $n = 2-reopened ] || { xcrun simctl terminate "$D" $ID; sleep 3; }
done
echo PASS
