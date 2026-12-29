#!/bin/bash
set -euo pipefail
app=Desklive.app/Contents
mkdir -p "$app/MacOS" "$app/Resources" Desklive.iconset
cp src/Mac/Info.plist "$app/"
plutil -lint "$app/Info.plist"
cp src/Beach/index.html "$app/Resources/"
node <<'JS'
const fs=require('node:fs'),{Resvg}=require('@resvg/resvg-js');
const svg=fs.readFileSync('src/Beach/index.html','utf8').match(/<svg id="mark"[\s\S]*?<\/svg>/)[0];
for(const n of [16,32,128,256,512])for(const scale of [1,2]){
  const data=new Resvg(svg,{fitTo:{mode:'width',value:n*scale}}).render().asPng();
  fs.writeFileSync('Desklive.iconset/icon_'+n+'x'+n+(scale===2?'@2x':'')+'.png',data);
}
JS
iconutil -c icns Desklive.iconset -o "$app/Resources/Desklive.icns"
for cpu in arm64 x86_64; do
  xcrun swiftc -swift-version 5 -O -target "$cpu-apple-macosx13.0" src/Mac/main.swift -o "Desklive-$cpu"
done
bin="$app/MacOS/Desklive"
lipo -create Desklive-arm64 Desklive-x86_64 -output "$bin"
lipo "$bin" -verify_arch x86_64 arm64
lipo -info "$bin"
codesign --force --sign - Desklive.app
codesign --verify --strict --verbose Desklive.app
"$bin" --check
"$bin" --test-wallpaper || {
  result=$?
  if [ "$result" = 77 ]; then
    echo "::warning::This Mac runner has no WebGL 2 renderer. WebKit loaded, but GPU checks are limited to Chromium."
  else
    exit "$result"
  fi
}
ditto -c -k --sequesterRsrc --keepParent Desklive.app Desklive-macOS-universal.zip
