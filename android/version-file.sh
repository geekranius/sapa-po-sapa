#!/usr/bin/env bash
# Opis izdanja za nadogradnju iz aplikacije (Updater.kt): version-file.sh <mapa s APK-om iz Gradlea> <apk> <izlazna datoteka>
set -euo pipefail
meta="$1/output-metadata.json"
code=$(jq -er '.elements[0].versionCode' "$meta")
name=$(jq -er '.elements[0].versionName' "$meta")
printf 'code=%s\nname=%s\nsize=%s\nsha256=%s\n' "$code" "$name" "$(stat -c %s "$2")" "$(sha256sum "$2" | cut -d' ' -f1)" > "$3"
cat "$3"
