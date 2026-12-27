#!/usr/bin/env bash
# Builds Roxel.exe and Roxel-Studio.exe into public/downloads, from any system with Go installed.
set -euo pipefail
cd "$(dirname "$0")"
go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64
out=../../public/downloads; mkdir -p "$out"
export GOOS=windows GOARCH=amd64 CGO_ENABLED=0
go build -trimpath -ldflags "-s -w -H windowsgui" -o "$out/Roxel.exe" .
go build -trimpath -ldflags "-s -w -H windowsgui -X 'main.title=Roxel Studio' -X main.page=/create" -o "$out/Roxel-Studio.exe" .
