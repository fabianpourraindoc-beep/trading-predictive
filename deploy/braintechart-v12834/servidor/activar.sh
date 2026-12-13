#!/usr/bin/env bash
# La ejecuta el propietario UNA vez desde su PC. Crea una clave exclusiva, la limita en el servidor a un solo
# comando y carga los tres secretos en GitHub. No muestra ni guarda la clave: se borra al terminar.
set -euo pipefail
HOST=159.203.102.92; REPO=fabianpourraindoc-beep/trading-predictive; AQUI=$(cd "$(dirname "$0")" && pwd)
ADMIN=(-i "$HOME/.ssh/qte_demo_ed25519" -o BatchMode=yes -o StrictHostKeyChecking=yes)
command -v gh >/dev/null || PATH="$PATH:$(dirname "$(find "$HOME/tools/gh" -name gh.exe | head -1)")"
gh auth status >/dev/null
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
ssh-keygen -q -t ed25519 -N '' -C github-actions-trading -f "$T/clave"
tar -C "$AQUI/.." -cf - instalar.py servidor/qte-recibir-estudio | ssh "${ADMIN[@]}" root@$HOST "
 set -e; D=\$(mktemp -d); tar -C \$D -xf -
 install -d -m 755 /usr/local/lib/qte-estudio
 install -o root -g root -m 644 \$D/instalar.py /usr/local/lib/qte-estudio/instalar.py
 install -o root -g root -m 755 \$D/servidor/qte-recibir-estudio /usr/local/sbin/qte-recibir-estudio; rm -rf \$D
 id trading-deploy >/dev/null 2>&1 || useradd -m -s /bin/sh trading-deploy
 printf '%s\n' 'trading-deploy ALL=(qte) NOPASSWD: /usr/local/sbin/qte-recibir-estudio estado, /usr/local/sbin/qte-recibir-estudio desplegar, /usr/local/sbin/qte-recibir-estudio revertir' > /etc/sudoers.d/trading-deploy
 chmod 440 /etc/sudoers.d/trading-deploy; visudo -cf /etc/sudoers.d/trading-deploy >/dev/null
 install -d -o trading-deploy -g trading-deploy -m 700 /home/trading-deploy/.ssh"
PUB=$(cat "$T/clave.pub")
ssh "${ADMIN[@]}" root@$HOST "printf '%s\n' 'restrict,command=\"sudo -n -u qte /usr/local/sbin/qte-recibir-estudio \\\"\$SSH_ORIGINAL_COMMAND\\\"\" $PUB' > /home/trading-deploy/.ssh/authorized_keys
 chown trading-deploy: /home/trading-deploy/.ssh/authorized_keys; chmod 600 /home/trading-deploy/.ssh/authorized_keys"
ssh-keygen -F $HOST | grep -v '^#' > "$T/known"; test -s "$T/known"
echo "Prueba de la clave limitada:"; ssh -i "$T/clave" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$T/known" trading-deploy@$HOST estado
gh secret set TRADING_SSH_USER -R $REPO --body trading-deploy
gh secret set TRADING_SSH_KEY -R $REPO < "$T/clave"
gh secret set TRADING_KNOWN_HOSTS -R $REPO < "$T/known"
echo "Listo. Para retirar el acceso: borrar el usuario trading-deploy y los tres secretos."
