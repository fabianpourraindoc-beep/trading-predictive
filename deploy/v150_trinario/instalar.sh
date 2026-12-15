#!/usr/bin/env bash
# Instala el Tablero trinario V150 en una INSTANCIA AISLADA (nunca en /opt/qte/current).
# Uso (root):  bash instalar.sh /opt/qte/aislada-v150/current   |   revertir: bash instalar.sh <release> --revertir
set -euo pipefail
R="$1"; P="$R/app/qte/demo_publica"; H="$(cd "$(dirname "$0")" && pwd)"
case "$(readlink -f "$R")" in /opt/qte/releases/*|/opt/qte/current*) echo "Rechazado: solo instancias aisladas"; exit 2;; esac
if [ "${2:-}" = "--revertir" ]; then
  rm -f "$P/ext_trinario.py" "$P/trinario_nucleo.py" "$R/dist/trinario.html" "$R/dist/assets/trinario.js" "$R/dist/assets/trinario.css"
  sed -i 's/, "ext_trinario"\]/]/' "$P/extensiones.py"; echo revertido; exit 0
fi
cp "$H/app/ext_trinario.py" "$H/app/trinario_nucleo.py" "$P/"
cp "$H/dist/trinario.html" "$R/dist/"; cp "$H/dist/assets/trinario.js" "$H/dist/assets/trinario.css" "$R/dist/assets/"
grep -q '"ext_trinario"' "$P/extensiones.py" || sed -i 's/"ext_piloto"\]/"ext_piloto", "ext_trinario"]/' "$P/extensiones.py"
echo instalado
