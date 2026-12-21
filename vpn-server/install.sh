#!/usr/bin/env bash
# Supar VPN server — one-command installer (run as root on the VPS).
#   sudo bash install.sh
# It installs dependencies, sets up forwarding/NAT, asks for a password,
# and starts the server as a systemd service that restarts on reboot.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run with sudo:  sudo bash install.sh"
  exit 1
fi

cd "$(dirname "$0")"
SERVER_DIR="$(pwd)"

bash setup.sh

echo
echo "==> Set a password for the VPN (you will type the same one in the phone app)."
echo "    Use letters, numbers, - _ . only (at least 6 characters)."
read -rsp "    Password: " VPN_PASS
echo
if ! echo "$VPN_PASS" | grep -Eq '^[A-Za-z0-9._-]{6,}$'; then
  echo "Password must be 6+ characters and contain only letters, numbers, - _ ."
  exit 1
fi

echo "==> Creating systemd service…"
printf "VPN_PASSWORD='%s'\n" "$VPN_PASS" > /etc/supar-vpn.env
chmod 600 /etc/supar-vpn.env

cat > /etc/systemd/system/supar-vpn.service <<UNIT
[Unit]
Description=Supar VPN server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
EnvironmentFile=/etc/supar-vpn.env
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
Supar VPN server is running!

In the Supar VPN app on your phone enter:
    Server IP : ${PUBLIC_IP}
    Port      : 51820
    Password  : the password you just typed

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
