#!/usr/bin/env python3
"""
Supar Tunnel VPN server — encrypted IP-over-UDP tunnel for ONE Linux VPS,
with per-user accounts and a small admin panel.

  Phone (Supar VPN app, user login) --AES-256-GCM encrypted UDP--> this server
  this server writes plain IP packets into a TUN device (tun0); Linux NATs
  them to the internet. Replies return through tun0, encrypted to the phone.

Accounts: each user has username + password. The app proves the password with
an HMAC challenge-response (the password itself never travels), then uses a
key derived from the password (PBKDF2, salt = "supar-<username>") for the
tunnel. Admins manage users at  http://<server-ip>:8080/admin.html

Run as root on a Linux VPS:
    sudo ADMIN_PASSWORD='panel-password' python3 server.py
    # first user (optional here; or create later in the admin panel):
    #   python3 server.py --add-user USERNAME --add-pass PASSWORD --days 30

Requirements: python3, pip package "cryptography", iproute2, root (/dev/net/tun).
"""

import argparse
import base64
import fcntl
import hashlib
import hmac
import json
import os
import secrets
import socket
import struct
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
except ImportError:
    sys.exit("Missing dependency. Run:  pip3 install cryptography  (or bash install.sh)")

ITERATIONS = 200_000                 # must match PacketCrypto.kt in the app
NONCE_LEN = 12
TAG_LEN = 16
TUNSETIFF = 0x40045400
IFF_TUN = 0x0001
IFF_NO_PI = 0x1000
API_VERSION = "2.0"
HERE = Path(__file__).resolve().parent


# --------------------------------------------------------------------------- #
# Crypto helpers (must stay byte-compatible with the Android app)
# --------------------------------------------------------------------------- #

def derive_key(password: str, username: str) -> bytes:
    """PBKDF2-HMAC-SHA256(password, salt='supar-<username>') -> 32-byte key."""
    salt = f"supar-{username}".encode("utf-8")
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS, dklen=32)


def hmac_hex(key: bytes, message: str) -> str:
    return hmac.new(key, message.encode("utf-8"), hashlib.sha256).hexdigest()


class PacketCrypto:
    """AES-256-GCM for one user's key. Wire format: [12-byte nonce][ciphertext+16-byte tag]."""

    def __init__(self, key: bytes):
        self._aes = AESGCM(key)

    def encrypt(self, packet: bytes) -> bytes:
        nonce = os.urandom(NONCE_LEN)
        return nonce + self._aes.encrypt(nonce, packet, None)

    def decrypt(self, data: bytes):
        if len(data) <= NONCE_LEN + TAG_LEN:
            return None
        try:
            return self._aes.decrypt(data[:NONCE_LEN], data[NONCE_LEN:], None)
        except Exception:
            return None  # wrong key or corrupted packet


def pack_frame(username: str, encrypted: bytes) -> bytes:
    u = username.encode("utf-8")[:32]
    return bytes([len(u)]) + u + encrypted


def unpack_frame(data: bytes):
    """Returns (username, encrypted_bytes) or (None, None)."""
    if len(data) < 1:
        return None, None
    n = data[0]
    if n == 0 or n > 32 or len(data) < 1 + n + NONCE_LEN + TAG_LEN:
        return None, None
    try:
        username = data[1:1 + n].decode("utf-8")
    except UnicodeDecodeError:
        return None, None
    return username, data[1 + n:]


# --------------------------------------------------------------------------- #
# Tokens (login sessions + admin sessions), signed with a server secret
# --------------------------------------------------------------------------- #

def get_or_create_secret(path: Path) -> bytes:
    if path.exists():
        return bytes.fromhex(path.read_text().strip())
    secret = secrets.token_bytes(32)
    path.write_text(secret.hex())
    os.chmod(path, 0o600)
    return secret


def make_token(secret: bytes, subject: str, ttl_seconds: int) -> str:
    payload = f"{subject}|{int(time.time()) + ttl_seconds}"
    sig = hmac.new(secret, payload.encode(), hashlib.sha256).hexdigest()
    return base64.urlsafe_b64encode(payload.encode()).decode() + "." + sig


def verify_token(secret: bytes, token: str, prefix: str = ""):
    try:
        b64, sig = token.split(".", 1)
        payload = base64.urlsafe_b64decode(b64.encode()).decode()
        expected = hmac.new(secret, payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, sig):
            return None
        subject, exp = payload.rsplit("|", 1)
        if int(exp) < int(time.time()):
            return None
        if prefix and not subject.startswith(prefix):
            return None
        return subject
    except Exception:
        return None


def iso_expiry(epoch: int) -> str:
    if not epoch:
        return "Never"
    return datetime.fromtimestamp(epoch, tz=timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


# --------------------------------------------------------------------------- #
# User store (users.json next to this file by default)
# --------------------------------------------------------------------------- #

class UserStore:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.lock = threading.Lock()
        self.users = {}
        self._load()

    def _load(self):
        if self.path.exists():
            try:
                data = json.loads(self.path.read_text())
                self.users = data.get("users", {})
            except Exception:
                self.users = {}

    def _save(self):
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps({"users": self.users}, indent=2))
        os.replace(tmp, self.path)

    @staticmethod
    def _allowed(rec) -> bool:
        if not rec or rec.get("disabled"):
            return False
        exp = int(rec.get("expires_at", 0))
        return exp == 0 or exp > int(time.time())

    def key_for(self, username: str):
        """Tunnel key bytes for an active user, else None."""
        with self.lock:
            rec = self.users.get(username)
            if not self._allowed(rec):
                return None
            return bytes.fromhex(rec["verifier"])

    def record_for(self, username: str):
        with self.lock:
            return self.users.get(username)

    def create_or_update(self, username: str, password: str, days: int):
        verifier = derive_key(password, username).hex()
        if days and days > 0:
            exp = int(time.time()) + int(days) * 86400
        else:
            exp = 0
        with self.lock:
            rec = self.users.get(username, {})
            rec.update({"verifier": verifier, "expires_at": exp, "disabled": False})
            rec.setdefault("created_at", int(time.time()))
            self.users[username] = rec
            self._save()
            return self._public(username, rec)

    def set_disabled(self, username: str, disabled: bool):
        with self.lock:
            if username in self.users:
                self.users[username]["disabled"] = disabled
                self._save()
                return self._public(username, self.users[username])
        return None

    def delete(self, username: str):
        with self.lock:
            if username in self.users:
                del self.users[username]
                self._save()
                return True
        return False

    def list_users(self):
        with self.lock:
            return [self._public(name, rec) for name, rec in sorted(self.users.items())]

    @staticmethod
    def _public(username, rec):
        return {
            "username": username,
            "disabled": bool(rec.get("disabled")),
            "expires_at": iso_expiry(int(rec.get("expires_at", 0))),
            "expired": bool(rec.get("expires_at")) and int(rec["expires_at"]) < int(time.time()),
        }


# --------------------------------------------------------------------------- #
# HTTP API: challenge-response login + admin panel API
# --------------------------------------------------------------------------- #

class Handler(BaseHTTPRequestHandler):
    server_version = "SuparVPN/2.0"

    # -- plumbing ---------------------------------------------------------- #
    def log_message(self, fmt, *args):
        pass  # keep the console clean

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length) if length else b"{}"
            return json.loads(raw.decode())
        except Exception:
            return {}

    def is_admin(self):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return False
        return verify_token(self.server.secret, auth[7:], prefix="admin") is not None

    # -- routes ------------------------------------------------------------ #
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path in ("/admin.html", "/admin"):
            self.serve_admin_page()
        elif path == "/api/health":
            self.send_json({"ok": True, "app": "Supar Tunnel VPN", "version": API_VERSION})
        elif path == "/api/challenge":
            user = (parse_qs(parsed.query).get("user") or [""])[0]
            self.prune_nonces()
            nonce = secrets.token_hex(16)
            self.server.nonces[nonce] = (user, time.time() + 300)
            self.send_json({"nonce": nonce, "username": user})
        elif path == "/api/admin/users":
            if not self.is_admin():
                self.send_json({"error": "admin login required"}, 401)
            else:
                self.send_json({"users": self.server.store.list_users()})
        elif path == "/":
            self.send_json({"app": "Supar Tunnel VPN server", "version": API_VERSION,
                            "admin_panel": "/admin.html"})
        else:
            self.send_json({"error": "not found"}, 404)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        body = self.read_json()
        if path == "/api/login":
            self.handle_login(body)
        elif path == "/api/admin/login":
            if self.server.admin_password and hmac.compare_digest(
                    str(body.get("password", "")), self.server.admin_password):
                token = make_token(self.server.secret, "admin", 12 * 3600)
                self.send_json({"ok": True, "token": token})
            else:
                self.send_json({"error": "Wrong admin password"}, 401)
        elif path == "/api/admin/users":
            if not self.is_admin():
                self.send_json({"error": "admin login required"}, 401)
                return
            username = str(body.get("username", "")).strip()
            password = str(body.get("password", ""))
            days = body.get("days", 30)
            if not (3 <= len(username) <= 32) or any(c.isspace() for c in username):
                self.send_json({"error": "Username must be 3-32 characters, no spaces"}, 400)
            elif len(password) < 6:
                self.send_json({"error": "Password must be at least 6 characters"}, 400)
            else:
                user = self.server.store.create_or_update(username, password, int(days or 0))
                self.send_json({"ok": True, "user": user})
        elif path.startswith("/api/admin/users/"):
            if not self.is_admin():
                self.send_json({"error": "admin login required"}, 401)
                return
            username = unquote(path[len("/api/admin/users/"):])
            action = str(body.get("action", ""))
            store = self.server.store
            if action == "disable":
                user = store.set_disabled(username, True)
            elif action == "enable":
                user = store.set_disabled(username, False)
            elif action == "delete":
                ok = store.delete(username)
                self.send_json({"ok": ok})
                return
            else:
                self.send_json({"error": "unknown action"}, 400)
                return
            if user is None:
                self.send_json({"error": "user not found"}, 404)
            else:
                self.send_json({"ok": True, "user": user})
        else:
            self.send_json({"error": "not found"}, 404)

    def handle_login(self, body):
        user = str(body.get("user", ""))
        nonce = str(body.get("nonce", ""))
        proof = str(body.get("proof", ""))
        entry = self.server.nonces.pop(nonce, None)  # single-use
        if not entry or entry[0] != user or entry[1] < time.time():
            self.send_json({"error": "Login expired, try again"}, 401)
            return
        rec = self.server.store.record_for(user)
        if not rec or not UserStore._allowed(rec):
            code = 403 if rec else 401
            self.send_json({"error": "Account disabled or expired" if rec else "Invalid username or password"}, code)
            return
        key = bytes.fromhex(rec["verifier"])
        expected = hmac_hex(key, nonce)
        if not hmac.compare_digest(expected, proof):
            self.send_json({"error": "Invalid username or password"}, 401)
            return
        token = make_token(self.server.secret, f"user:{user}", 12 * 3600)
        self.send_json({
            "ok": True,
            "username": user,
            "token": token,
            "expires_at": iso_expiry(int(rec.get("expires_at", 0))),
        })

    def prune_nonces(self):
        now = time.time()
        dead = [n for n, (_, exp) in self.server.nonces.items() if exp < now]
        for n in dead:
            self.server.nonces.pop(n, None)

    def serve_admin_page(self):
        page = HERE / "admin.html"
        if not page.exists():
            self.send_json({"error": "admin.html missing on server"}, 404)
            return
        body = page.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


# --------------------------------------------------------------------------- #
# TUN device
# --------------------------------------------------------------------------- #

def create_tun(name: str, address: str, mtu: int) -> int:
    fd = os.open("/dev/net/tun", os.O_RDWR)
    flags = IFF_TUN | IFF_NO_PI
    fcntl.ioctl(fd, TUNSETIFF, struct.pack("16sH", name.encode(), flags), True)
    subprocess.run(["ip", "addr", "add", address, "dev", name], check=False)
    subprocess.run(["ip", "link", "set", name, "up", "mtu", str(mtu)], check=False)
    return fd


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #

def main() -> int:
    parser = argparse.ArgumentParser(description="Supar Tunnel VPN server")
    parser.add_argument("--port", type=int, default=51820, help="UDP tunnel port (default 51820)")
    parser.add_argument("--api-port", type=int, default=8080, help="HTTP API/admin port (default 8080)")
    parser.add_argument("--admin-pass", default=os.environ.get("ADMIN_PASSWORD", ""),
                        help="Admin panel password (or ADMIN_PASSWORD env)")
    parser.add_argument("--tun-name", default="tun0")
    parser.add_argument("--tun-address", default="10.8.0.1/24",
                        help="Server end of the tunnel (phone uses 10.8.0.2/24)")
    parser.add_argument("--mtu", type=int, default=1400,
                        help="Must match the app TUN MTU (1400 avoids UDP fragmentation)")
    parser.add_argument("--users-file", default=str(HERE / "users.json"))
    parser.add_argument("--secret-file", default=str(HERE / ".vpn-secret"))
    parser.add_argument("--add-user", dest="add_user", default="", help="Create/update a user then continue")
    parser.add_argument("--add-pass", dest="add_pass", default="", help="Password for --add-user")
    parser.add_argument("--days", type=int, default=30, help="Validity days for --add-user (0 = never expires)")
    args = parser.parse_args()

    secret = get_or_create_secret(Path(args.secret_file))
    store = UserStore(Path(args.users_file))

    if args.add_user:
        if len(args.add_pass) < 6:
            sys.exit("--add-user needs --add-pass with at least 6 characters")
        user = store.create_or_update(args.add_user, args.add_pass, args.days)
        print(f"User saved: {user['username']}  expires: {user['expires_at']}", flush=True)

    if os.geteuid() != 0:
        sys.exit("Must run as root (needs /dev/net/tun). Try: sudo python3 server.py ...")

    tun_fd = create_tun(args.tun_name, args.tun_address, args.mtu)

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("0.0.0.0", args.port))

    state = {"addr": None, "username": None, "key": None, "up": 0, "down": 0}
    crypto_cache = {}
    lock = threading.Lock()

    def crypto_for(username, key):
        with lock:
            c = crypto_cache.get(username)
            if c is None:
                c = PacketCrypto(key)
                crypto_cache[username] = c
            return c

    def tun_to_client():
        while True:
            try:
                packet = os.read(tun_fd, 65535)
            except OSError:
                return
            if not packet:
                continue
            with lock:
                addr, username, key = state["addr"], state["username"], state["key"]
            if addr is None or username is None or key is None:
                continue
            try:
                framed = pack_frame(username, crypto_for(username, key).encrypt(packet))
                sock.sendto(framed, addr)
                with lock:
                    state["down"] += len(packet)
            except OSError:
                pass

    thread = threading.Thread(target=tun_to_client, daemon=True, name="tun-to-client")
    thread.start()

    httpd = ThreadingHTTPServer(("0.0.0.0", args.api_port), Handler)
    httpd.store = store
    httpd.secret = secret
    httpd.admin_password = args.admin_pass
    httpd.nonces = {}
    threading.Thread(target=httpd.serve_forever, daemon=True, name="api").start()

    print(f"Supar Tunnel VPN server: UDP tunnel :{args.port}  API/admin :{args.api_port}  tun={args.tun_name}", flush=True)
    if args.admin_pass:
        print(f"Admin panel: http://<this-server-ip>:{args.api_port}/admin.html", flush=True)
    else:
        print("WARNING: no admin password set (ADMIN_PASSWORD) — admin panel disabled.", flush=True)
    print("Waiting for the Supar VPN app to connect…", flush=True)

    try:
        while True:
            data, addr = sock.recvfrom(65535)
            username, encrypted = unpack_frame(data)
            if username is None:
                continue
            key = store.key_for(username)
            if key is None:
                continue  # unknown / disabled / expired user
            plain = crypto_for(username, key).decrypt(encrypted)
            if plain is None:
                continue
            with lock:
                if state["username"] != username:
                    print(f"Client connected: {username} from {addr[0]}:{addr[1]}", flush=True)
                state.update({"addr": addr, "username": username, "key": key})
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
