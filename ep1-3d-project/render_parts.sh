#!/bin/bash
cd "$(dirname "$0")"
export CHROME_PATH=$(ls -d /opt/pw-browsers/chromium-1243/chrome-linux*/chrome) GL=swiftshader
B=(0 13 26 39 52.0)
for i in 0 1 2 3; do node render.mjs video part$i.mp4 30 ${B[$i]} ${B[$((i+1))]} > part$i.log 2>&1 & done
wait; echo done
