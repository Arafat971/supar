#!/usr/bin/env bash
# Supar Tunnel VPN server — one-command installer (run as root on the VPS).
#   sudo bash install.sh
# Installs dependencies, sets up forwarding/NAT, asks for an admin password
# and (optionally) the first user, then starts the server as a systemd
# service that restarts on reboot: tunnel UDP :51820 + API/admin :8080.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run with sudo:  sudo bash install.sh"
  exit 1
fi

cd "$(dirname "$0")"
SERVER_DIR="$(pwd)"

bash setup.sh

valid_secret() { echo "$1" | grep -Eq '^[A-Za-z0-9._-]{6,}$'; }

echo
echo "==> Admin panel password (for http://<server-ip>:8080/admin.html)"
echo "    Use letters, numbers, - _ . only (at least 6 characters)."
read -rsp "    Admin password: " ADMIN_PASS
echo
if ! valid_secret "$ADMIN_PASS"; then
  echo "Admin password must be 6+ characters and contain only letters, numbers, - _ ."
  exit 1
fi

echo
echo "==> Create the first VPN user now? (You can add more later in the admin panel)"
read -rp "    Username (blank = skip): " FIRST_USER
FIRST_PASS=""
DAYS=30
if [ -n "$FIRST_USER" ]; then
  if ! echo "$FIRST_USER" | grep -Eq '^[A-Za-z0-9._-]{3,32}$'; then
    echo "Username must be 3-32 characters: letters, numbers, - _ ."
    exit 1
  fi
  read -rsp "    User password (at least 6 characters): " FIRST_PASS
  echo
  if ! valid_secret "$FIRST_PASS"; then
    echo "User password must be 6+ characters and contain only letters, numbers, - _ ."
    exit 1
  fi
  read -rp "    Valid for how many days? (30): " DAYS
  DAYS="${DAYS:-30}"
  case "$DAYS" in
    ''|*[!0-9]*) echo "Days must be a number."; exit 1 ;;
  esac
  python3 - "$SERVER_DIR" "$FIRST_USER" "$FIRST_PASS" "$DAYS" <<'PY'
import sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import server
store = server.UserStore(Path(sys.argv[1]) / "users.json")
user = store.create_or_update(sys.argv[2], sys.argv[3], int(sys.argv[4]))
print(f"    Created user '{user['username']}' (expires {user['expires_at']})")
PY
fi
rm -rf "$SERVER_DIR/__pycache__"

echo "==> Creating systemd service…"
printf "ADMIN_PASSWORD='%s'\n" "$ADMIN_PASS" > /etc/supar-vpn.env
chmod 600 /etc/supar-vpn.env

cat > /etc/systemd/system/supar-vpn.service <<UNIT
[Unit]
Description=Supar Tunnel VPN server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
EnvironmentFile=/etc/supar-vpn.env
WorkingDirectory=${SERVER_DIR}
ExecStart=/usr/bin/python3 ${SERVER_DIR}/server.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now supar-vpn
sleep 2

if systemctl is-active --quiet supar-vpn; then
  PUBLIC_IP="$(curl -fsS https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
  cat <<SUMMARY

============================================================
Supar Tunnel VPN server is running!

Admin panel (open in any browser):
    http://${PUBLIC_IP}:8080/admin.html

In the Supar VPN app on the phone enter:
    Server IP : ${PUBLIC_IP}
    Port      : 51820
    Username  : ${FIRST_USER:-<the user you created in the panel>}
    Password  : ${FIRST_USER:+that user's password}

Useful commands:
    systemctl status supar-vpn     # is it running?
    journalctl -u supar-vpn -f     # live logs
    systemctl restart supar-vpn    # restart
============================================================

SUMMARY
else
  echo "Service failed to start. Check logs:  journalctl -u supar-vpn -n 50"
  exit 1
fi
