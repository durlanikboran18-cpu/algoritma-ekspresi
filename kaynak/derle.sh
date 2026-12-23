#!/bin/sh
# 3D metroyu siteye hazırlar: blender/metro.glb ve ankara.glb -> assets/metro/*.js, kaynak/*.js -> js/metro3d.js
# Gerekli: npm i three@0.170 esbuild @gltf-transform/cli  (NODE_PATH ile başka klasörden de verilebilir)
set -e
cd "$(dirname "$0")/.."
B="${NODE_PATH:-node_modules}/.bin"
kucult() { # model adı, değişken adı, çıktı
"$B/gltf-transform" optimize "blender/$1.glb" "/tmp/$1-kucuk.glb" --compress meshopt --simplify false --instance false --join false --flatten false --palette false --texture-compress false --prune-attributes false
{ printf 'window.%s="' "$2"; base64 -w0 "/tmp/$1-kucuk.glb"; printf '";\n'; } > "assets/metro/$3"
}
mkdir -p assets/metro
kucult metro METRO_GLB model.js
kucult ankara ANKARA_GLB ankara.js
"$B/esbuild" kaynak/metro3d.js --bundle --minify --format=iife --target=es2021 --legal-comments=eof --outfile=js/metro3d.js
