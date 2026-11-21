#!/bin/sh
# Proves the package as it would be published: pack it, install the tarball somewhere empty,
# and run the installed command. Needs the network once, to fetch dependencies.
set -e
cd "$(dirname "$0")/.."
npm run -s build
tmp=$(mktemp -d)
tarball=$(npm pack --silent --pack-destination "$tmp")
mkdir "$tmp/app" && cd "$tmp/app"
npm init -y >/dev/null
nice -n 10 npm install --no-audit --no-fund --silent "$tmp/$tarball"
npx formfill help | head -1
npx formfill demo --out demo | tail -1
test -f demo/out/loan-agreement-row-3.docx
node -e 'import("formfill").then((m) => { if (typeof m.fillForm !== "function") process.exit(1); console.log("library import ok"); })'
echo "pack check passed: $tarball"
