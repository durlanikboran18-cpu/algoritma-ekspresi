#!/bin/sh
# 3D metroyu siteye hazırlar: blender/metro.glb -> assets/metro/model.js, kaynak/metro3d.js -> js/metro3d.js
# Gerekli: npm i three@0.170 esbuild @gltf-transform/cli  (NODE_PATH ile başka klasörden de verilebilir)
set -e
cd "$(dirname "$0")/.."
B="${NODE_PATH:-node_modules}/.bin"
"$B/gltf-transform" optimize blender/metro.glb /tmp/metro-kucuk.glb --compress meshopt --simplify false --instance false --join false --flatten false --palette false --texture-compress false --prune-attributes false
mkdir -p assets/metro
{ printf 'window.METRO_GLB="'; base64 -w0 /tmp/metro-kucuk.glb; printf '";\n'; } > assets/metro/model.js
"$B/esbuild" kaynak/metro3d.js --bundle --minify --format=iife --target=es2021 --legal-comments=eof --outfile=js/metro3d.js
