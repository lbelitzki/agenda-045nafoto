#!/bin/sh
# Junta o adaptador da planilha + as regras (js/core.js) num único Code.gs para colar no Apps Script.
cd "$(dirname "$0")"
{ cat adapter.gs; echo; cat ../js/core.js; } > Code.gs
echo "Code.gs gerado."
