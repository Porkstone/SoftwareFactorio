#!/usr/bin/env bash
set -euo pipefail

repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
electron_version=45.6.0
runtime="electron-v$electron_version-darwin-arm64.zip"
# SHA-256 published in the Electron release's SHASUMS256.txt.
digest=991f1fd0f39a7583f5699db441b706972b9dc8a7bfebf729f0ce1de8e4f49a41
cache_dir=${SF_ELECTRON_CACHE:-"$repo/.build/electron"}
signer=${SF_RCODESIGN:-rcodesign}
version=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["version"])' "$repo/prototype/package.json")
archive="SoftwareFactorio-$version-macOS-arm64.zip"

mkdir -p "$cache_dir" "$repo/.build" "$repo/dist"
stage=$(mktemp -d "$repo/.build/macos.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
if [[ ! -f "$cache_dir/$runtime" ]]; then
  curl -fLsS --retry 3 "https://github.com/electron/electron/releases/download/v$electron_version/$runtime" -o "$stage/$runtime"
  echo "$digest  $stage/$runtime" | shasum -a 256 -c -
  mv "$stage/$runtime" "$cache_dir/$runtime"
else
  echo "$digest  $cache_dir/$runtime" | shasum -a 256 -c -
fi
unzip -q "$cache_dir/$runtime" -d "$stage"
app="$stage/Software Factorio.app"
mv "$stage/Electron.app" "$app"
resources="$app/Contents/Resources"
rm "$resources/default_app.asar"
mkdir "$resources/app"
cp "$repo/prototype/"{package.json,main.cjs,index.html,game.css,campaign.js,proximity.js,geography.js,market.js,simulation.js,visits.js,avatar.js,world.js,launch.js,audio.js,game.js} "$resources/app/"
mv "$stage/LICENSE" "$stage/LICENSES.chromium.html" "$resources/"
python3 - "$app/Contents/Info.plist" "$version" <<'PY'
import plistlib
import sys
from pathlib import Path

path = Path(sys.argv[1])
info = plistlib.loads(path.read_bytes())
info.update(CFBundleName="Software Factorio", CFBundleDisplayName="Software Factorio",
            CFBundleIdentifier="com.porkstone.softwarefactorio", CFBundleVersion=sys.argv[2],
            CFBundleShortVersionString=sys.argv[2], LSApplicationCategoryType="public.app-category.simulation-games")
del info["ElectronAsarIntegrity"]  # The game is shipped as loose resources.
path.write_bytes(plistlib.dumps(info))

# Electron locates its helpers by their executable names. Declare those names
# in the helper plists as well so the bundle signer seals each helper correctly.
for helper in (path.parent / "Frameworks").glob("Electron Helper*.app"):
    helper_path = helper / "Contents/Info.plist"
    helper_info = plistlib.loads(helper_path.read_bytes())
    suffix = helper.stem.removeprefix("Electron Helper").strip(" ()").lower()
    helper_info["CFBundleIdentifier"] = info["CFBundleIdentifier"] + ".helper" + ("." + suffix if suffix else "")
    helper_info["CFBundleExecutable"] = helper.stem
    helper_path.write_bytes(plistlib.dumps(helper_info))
PY
"$signer" sign "$app"
# Store framework symlinks as links. Finder will recreate the native bundle layout.
(cd "$stage" && zip -qry "$archive" 'Software Factorio.app')
mv "$stage/$archive" "$repo/dist/$archive"
shasum -a 256 "$repo/dist/$archive"
