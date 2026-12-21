#!/usr/bin/env python3
"""
Local tests for Supar Tunnel VPN — no root, no TUN device, no VPS needed.

Covers: packet splitting, encrypted UDP round-trip (phone <-> server framing),
wrong-password rejection, and the full login flow over HTTP loopback:
challenge-response login, admin login, create/disable user.

Run:  pip3 install cryptography   (or: bash install.sh)
      python3 test_local.py
"""

import json
import secrets
import socket
import sys
import tempfile
import threading
import urllib.error
import urllib.parse
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import server  # noqa: E402

PASSWORD = "test-password-123"
USERNAME = "ali"


def make_ip_packet(total_len: int, fill: int) -> bytes:
    header = bytearray(20)
    header[0] = 0x45  # IPv4, IHL = 5 (20-byte header)
    header[2:4] = total_len.to_bytes(2, "big")
    return bytes(header) + bytes([fill]) * (total_len - 20)


def extract_packets(acc: bytearray):
    """Mirror of the Kotlin upstreamLoop splitting logic (IPv4 total-length field)."""
    packets = []
    while len(acc) >= 20:
        ihl = (acc[0] & 0x0F) * 4
        total_len = (acc[2] << 8) | acc[3]
        if ihl < 20 or total_len < ihl or total_len > 65535:
            acc.clear()
            break
        if len(acc) < total_len:
            break
        packets.append(bytes(acc[:total_len]))
        del acc[:total_len]
    return packets


def http_json(method, url, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


def app_login(base, username, password):
    """Exactly what the Android app does: challenge, then HMAC proof (no password sent)."""
    with urllib.request.urlopen(f"{base}/api/challenge?user={urllib.parse.quote(username)}", timeout=5) as r:
        nonce = json.loads(r.read().decode())["nonce"]
    key = server.derive_key(password, username)
    proof = server.hmac_hex(key, nonce)
    return http_json("POST", f"{base}/api/login", {"user": username, "nonce": nonce, "proof": proof})


def main() -> int:
    # 1) Packet splitting -------------------------------------------------- #
    p1 = make_ip_packet(60, 1)
    p2 = make_ip_packet(40, 2)
    p3 = make_ip_packet(50, 3)
    acc = bytearray(p1 + p2 + p3[:10])
    assert extract_packets(acc) == [p1, p2]
    assert bytes(acc) == p3[:10]
    acc += p3[10:]
    assert extract_packets(acc) == [p3]
    print("PASS  packet splitting (two packets + partial third)")

    # 2) Framed encrypted UDP round-trip over loopback --------------------- #
    client = server.PacketCrypto(server.derive_key(PASSWORD, USERNAME))
    srv = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    srv.bind(("127.0.0.1", 0))
    srv.settimeout(5)
    port = srv.getsockname()[1]
    cli = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    cli.settimeout(5)

    reply_packet = make_ip_packet(48, 9)
    result = {}

    def serve_once():
        data, addr = srv.recvfrom(65535)
        user, encrypted = server.unpack_frame(data)
        result["user"] = user
        key = server.derive_key(PASSWORD, user)
        result["plain"] = server.PacketCrypto(key).decrypt(encrypted)
        framed = server.pack_frame(user, client.encrypt(reply_packet))
        srv.sendto(framed, addr)

    t = threading.Thread(target=serve_once, daemon=True)
    t.start()
    cli.sendto(server.pack_frame(USERNAME, client.encrypt(p1)), ("127.0.0.1", port))
    data, _ = cli.recvfrom(65535)
    t.join(5)
    srv.close()
    cli.close()

    assert result.get("user") == USERNAME and result.get("plain") == p1
    print("PASS  phone -> server framed encrypted packet decrypts correctly")

    user2, enc2 = server.unpack_frame(data)
    reply_plain = client.decrypt(enc2)
    assert user2 == USERNAME and reply_plain == reply_packet
    print("PASS  server -> phone framed encrypted reply decrypts correctly")

    wrong = server.PacketCrypto(server.derive_key("wrong-password", USERNAME))
    assert wrong.decrypt(enc2) is None
    print("PASS  wrong password key is rejected")

    # 3) HTTP login + admin flow over loopback ----------------------------- #
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        store = server.UserStore(td / "users.json")
        secret = server.get_or_create_secret(td / ".vpn-secret")
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        httpd.store = store
        httpd.secret = secret
        httpd.admin_password = "admin-secret"
        httpd.nonces = {}
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{httpd.server_address[1]}"
        try:
            code, _ = http_json("POST", f"{base}/api/admin/login", {"password": "nope"})
            assert code == 401, code
            code, body = http_json("POST", f"{base}/api/admin/login", {"password": "admin-secret"})
            assert code == 200 and body.get("token"), body
            admin_token = body["token"]
            print("PASS  admin login (wrong rejected, right accepted)")

            code, body = http_json("POST", f"{base}/api/admin/users",
                                   {"username": USERNAME, "password": PASSWORD, "days": 30},
                                   token=admin_token)
            assert code == 200 and body["user"]["username"] == USERNAME, body
            print("PASS  admin creates user")

            code, body = app_login(base, USERNAME, PASSWORD)
            assert code == 200 and body.get("token") and body.get("expires_at"), body
            print(f"PASS  user challenge-response login (expires {body['expires_at']})")

            code, _ = app_login(base, USERNAME, "bad-password")
            assert code == 401, code
            print("PASS  user login with wrong password rejected")

            code, _ = http_json("POST", f"{base}/api/admin/users/{USERNAME}",
                                {"action": "disable"}, token=admin_token)
            assert code == 200
            code, _ = app_login(base, USERNAME, PASSWORD)
            assert code == 403, code
            print("PASS  disabled user cannot log in")

            code, body = http_json("GET", f"{base}/api/health")
            assert code == 200 and body.get("version") == server.API_VERSION, body
            print("PASS  health endpoint reports version " + server.API_VERSION)
        finally:
            httpd.shutdown()
            httpd.server_close()

    print("\nAll local tests passed. Tunnel protocol + accounts + admin API work.")
    print("Real-world test still needs: VPS server + Android APK (see VPN_BN.md).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
