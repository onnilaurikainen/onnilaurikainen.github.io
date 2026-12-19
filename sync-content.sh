#!/bin/sh
# Kopioi content.json -> content.js, jotta sivu toimii myös avaamalla index.html suoraan (file://).
# Aja tämä aina content.json-muutosten jälkeen:  sh sync-content.sh
set -e
cd "$(dirname "$0")"
{ printf '/* Generoitu tiedostosta content.json (sh sync-content.sh). Älä muokkaa tätä suoraan. */\nwindow.CONTENT = '; cat content.json; printf ';\n'; } > content.js
echo "content.js päivitetty."
