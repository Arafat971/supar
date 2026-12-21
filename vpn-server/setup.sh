#!/usr/bin/env bash
# One-time setup for the Supar VPN server on a Linux VPS (Debian/Ubuntu).
# Run as root:  sudo bash setup.sh
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run with sudo:  sudo bash setup.sh"
  exit 1
fi

echo "==> Installing packages…"
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y python3 python3-pip iproute2 iptables

echo "==> Installing Python cryptography library…"
python3 -m pip install --break-system-packages cryptography || pip3 install cryptography

echo "==> Enabling IPv4 forwarding…"
sysctl -w net.ipv4.ip_forward=1
echo "net.ipv4.ip_forward=1" > /etc/sysctl.d/99-suparvpn.conf

echo "==> Setting up NAT (traffic exits via the default network card)…"
IFACE="$(ip route show default | awk '/default/ {print $5; exit}')"
echo "    egress interface: $IFACE"
iptables -t nat -C POSTROUTING -o "$IFACE" -j MASQUERADE 2>/dev/null \
  || iptables -t nat -A POSTROUTING -o "$IFACE" -j MASQUERADE

echo "==> Opening UDP port 51820 in the firewall (if active)…"
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q -i "^Status: active"; then
  ufw allow 51820/udp
  ufw allow 8080/tcp
fi

cat <<'NEXT'

Done! Now start the server (keep this terminal open, or use tmux/screen):

    cd vpn-server
    sudo VPN_PASSWORD='your-strong-password' python3 server.py

Then in the Supar VPN app on your phone enter:
    Server IP : this server's public IP address
    Port      : 51820
    Password  : the same password you used above

NEXT
