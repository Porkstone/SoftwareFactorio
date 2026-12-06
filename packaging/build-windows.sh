#!/usr/bin/env bash
set -euo pipefail

repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
electron_version=45.6.0
runtime="electron-v$electron_version-win32-x64.zip"
cache_dir=${SF_ELECTRON_CACHE:-"$repo/.build/electron"}
compiler=${SF_MAKENSIS:-makensis}
version=$(sed -nE 's/^[[:space:]]*"version": "([0-9]+\.[0-9]+\.[0-9]+)",?$/\1/p' "$repo/prototype/package.json")
: "${version:?Missing application version}"
installer="SoftwareFactorio-Setup-$version-x64.exe"
output="$repo/dist/$installer"

mkdir -p -- "$cache_dir" "$repo/dist" "$repo/.build"
stage=$(mktemp -d "$repo/.build/windows.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
payload="$stage/payload"
mkdir -- "$payload"

release="https://github.com/electron/electron/releases/download/v$electron_version"
download() {
  if [[ ! -s "$cache_dir/$1" ]]; then
    curl --fail --silent --show-error --location --retry 3 "$release/$1" -o "$cache_dir/$1.partial"
    mv -- "$cache_dir/$1.partial" "$cache_dir/$1"
  fi
}
download "$runtime"
download SHASUMS256.txt
(
  cd -- "$cache_dir"
  awk -v path="$runtime" '$2 == path || $2 == "*" path { print; found=1 } END { if (!found) exit 1 }' SHASUMS256.txt |
    sha256sum --check --strict
)
unzip -q "$cache_dir/$runtime" -d "$payload"
mv -- "$payload/electron.exe" "$payload/SoftwareFactorio.exe"
rm -f -- "$payload/resources/default_app.asar"
mkdir -p -- "$payload/resources/app"
cp -- "$repo/prototype/"{package.json,main.cjs,index.html,game.css,campaign.js,proximity.js,geography.js,market.js,simulation.js,visits.js,avatar.js,world.js,launch.js,audio.js,game.js} "$payload/resources/app/"

"$compiler" "-DVERSION=$version" "-DINSTALLER=$stage/$installer" "-DPAYLOAD=$payload" "$repo/packaging/windows.nsi"
mv -f -- "$stage/$installer" "$output"
sha256sum "$output"
