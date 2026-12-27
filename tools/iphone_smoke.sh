#!/bin/bash
# Installs the app on a virtual iPhone, opens it, closes it, opens it again, and saves pictures to shots/
set -euo pipefail; mkdir -p shots; APP=ios/App/build/Build/Products/Release-iphonesimulator/App.app; ID=com.funmoney.casino
D=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')][-1])")
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b >/dev/null; xcrun simctl install "$D" "$APP"
for n in 1-open 2-reopened; do
  PID=$(xcrun simctl launch "$D" $ID | awk '{print $2}'); sleep 25; xcrun simctl io "$D" screenshot shots/$n.png
  kill -0 "$PID" || { echo "FAIL: the app closed by itself"; exit 1; }
  [ $n = 2-reopened ] || { xcrun simctl terminate "$D" $ID; sleep 2; }
done
pip3 install --quiet --break-system-packages pillow 2>/dev/null || pip3 install --quiet pillow
python3 - <<'P'
from PIL import Image
import sys
im=Image.open('shots/1-open.png').convert('RGB').resize((120,260));px=[im.getpixel((x,y)) for x in range(120) for y in range(260)]
import base64,io,glob,os
for f in sorted(glob.glob('shots/*.png')): # small copies in the build log
    s=Image.open(f).convert('RGB');s.thumbnail((300,660));b=io.BytesIO();s.save(b,'JPEG',quality=60);print(f'PICTURE {os.path.basename(f)} {base64.b64encode(b.getvalue()).decode()}')
sun=sum(r>225 and 180<g<235 and b<110 for r,g,b in px)/len(px);print(f'lobby sign covers {sun:.0%}');sys.exit(0 if sun>.03 else 'FAIL: the lobby did not appear')
P
echo PASS
