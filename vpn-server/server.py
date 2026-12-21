#!/usr/bin/env python3
"""
Supar VPN server — a tiny encrypted IP-over-UDP tunnel for ONE Linux VPS.

How it fits together:
  Phone (Supar VPN app) --AES-256-GCM encrypted UDP--> this server
  this server writes plain IP packets into a TUN device (tun0),
  Linux routes/NATs them to the internet (see setup.sh),
  replies come back through tun0 and are encrypted to the phone.

Run it as root on a Linux VPS:
    sudo VPN_PASSWORD='your-strong-password' python3 server.py

Requirements: python3, pip package "cryptography", iproute2, root (/dev/net/tun).

Security notes:
- The passphrase must match the one typed in the Android app.
- Anyone who knows the passphrase can use your server's bandwidth.
- Traffic is encrypted between phone and server; after the server it continues
  to the websites you visit as normal internet traffic.
"""

import argparse
import fcntl
import hashlib
import os
import socket
import struct
import subprocess
import sys
import threading

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
except ImportError:
    sys.exit("Missing dependency. Run:  pip3 install cryptography  (or bash setup.sh)")

SALT = b"supar-vpn-salt-v1"          # must match PacketCrypto.kt in the app
ITERATIONS = 200_000                 # must match PacketCrypto.kt
NONCE_LEN = 12
TAG_LEN = 16
TUNSETIFF = 0x40045400
IFF_TUN = 0x0001
IFF_NO_PI = 0x1000


def derive_key(passphrase: str) -> bytes:
    return hashlib.pbkdf2_hmac(
        "sha256", passphrase.encode("utf-8"), SALT, ITERATIONS, dklen=32
    )


class PacketCrypto:
    """Same wire format as the Android app: [12-byte nonce][ciphertext + 16-byte GCM tag]."""

    def __init__(self, passphrase: str):
        self._aes = AESGCM(derive_key(passphrase))

    def encrypt(self, packet: bytes) -> bytes:
        nonce = os.urandom(NONCE_LEN)
        return nonce + self._aes.encrypt(nonce, packet, None)

    def decrypt(self, data: bytes):
        if len(data) <= NONCE_LEN + TAG_LEN:
            return None
        try:
            return self._aes.decrypt(data[:NONCE_LEN], data[NONCE_LEN:], None)
        except Exception:
            return None  # wrong passphrase or corrupted packet


def create_tun(name: str, address: str, mtu: int) -> int:
    fd = os.open("/dev/net/tun", os.O_RDWR)
    flags = IFF_TUN | IFF_NO_PI
    fcntl.ioctl(fd, TUNSETIFF, struct.pack("16sH", name.encode(), flags), True)
    subprocess.run(["ip", "addr", "add", address, "dev", name], check=False)
    subprocess.run(["ip", "link", "set", name, "up", "mtu", str(mtu)], check=False)
    return fd


def main() -> int:
    parser = argparse.ArgumentParser(description="Supar VPN server")
    parser.add_argument("--port", type=int, default=51820, help="UDP listen port (default 51820)")
    parser.add_argument("--pass", dest="passphrase", default=os.environ.get("VPN_PASSWORD", ""),
                        help="Passphrase (or set VPN_PASSWORD env). Must match the app.")
    parser.add_argument("--tun-name", default="tun0")
    parser.add_argument("--tun-address", default="10.8.0.1/24",
                        help="Server end of the tunnel (phone uses 10.8.0.2/24)")
    parser.add_argument("--mtu", type=int, default=1400,
                        help="Must match the app TUN MTU (1400 avoids UDP fragmentation)")
    args = parser.parse_args()

    if len(args.passphrase) < 6:
        sys.exit("Passphrase too short: give at least 6 characters via --pass or VPN_PASSWORD.")
    if os.geteuid() != 0:
        sys.exit("Must run as root (needs /dev/net/tun). Try: sudo python3 server.py ...")

    crypto = PacketCrypto(args.passphrase)
    tun_fd = create_tun(args.tun_name, args.tun_address, args.mtu)

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("0.0.0.0", args.port))

    state = {"client": None, "up": 0, "down": 0}
    lock = threading.Lock()

    def tun_to_client():
        while True:
            try:
                packet = os.read(tun_fd, 65535)
            except OSError:
                return
            if not packet:
                continue
            with lock:
                client = state["client"]
            if client is None:
                continue  # nobody connected yet
            try:
                sock.sendto(crypto.encrypt(packet), client)
                with lock:
                    state["down"] += len(packet)
            except OSError:
                pass

    thread = threading.Thread(target=tun_to_client, daemon=True, name="tun-to-client")
    thread.start()

    print(f"Supar VPN server listening on UDP :{args.port}  tun={args.tun_name} {args.tun_address}", flush=True)
    print("Waiting for the Supar VPN app to connect…", flush=True)
    try:
        while True:
            data, addr = sock.recvfrom(65535)
            plain = crypto.decrypt(data)
            if plain is None:
                continue  # wrong passphrase / garbage — silently drop
            with lock:
                if state["client"] != addr:
                    state["client"] = addr
                    print(f"Client connected: {addr[0]}:{addr[1]}", flush=True)
                state["up"] += len(plain)
            try:
                os.write(tun_fd, plain)
            except OSError:
                pass
    except KeyboardInterrupt:
        print("\nStopped.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
