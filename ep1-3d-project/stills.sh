#!/bin/bash
# usage: stills.sh "t1,t2,..."  -> stills/sheet.png
cd "$(dirname "$0")"; rm -rf stills
export CHROME_PATH=$(ls -d /opt/pw-browsers/chromium-1243/chrome-linux*/chrome) GL=swiftshader
node render.mjs stills "$1" stills 2>&1 | grep -E "pageerror|Error|error" | grep -v "GPU stall\|404" | head
python3 -c "
import glob; from PIL import Image
fs=sorted(glob.glob('stills/t_*.png'), key=lambda f: float(f.split('_')[1][:-4])); n=len(fs); cols=min(7,n); rows=(n+cols-1)//cols
s=Image.new('RGB',(cols*240,rows*427))
for i,f in enumerate(fs): s.paste(Image.open(f).resize((240,427)),((i%cols)*240,(i//cols)*427))
s.save('stills/sheet.png'); print(n,'stills')"
