#!/usr/bin/env python3
"""
Local test for the Supar VPN tunnel protocol — no root, no TUN device, no VPS needed.

Simulates on 127.0.0.1:  app side --(encrypted UDP)--> server side --(encrypted UDP)--> app side
and checks packet splitting, encryption, and wrong-password rejection.

Run:  pip3 install cryptography   (or: bash setup.sh)
      python3 test_local.py
"""

import socket
import sys
import threading

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from server import PacketCrypto  # noqa: E402

PASSWORD = "test-password-123"


def make_ip_packet(total_len: int, fill: int) -> bytes:
    header = bytearray(20)
    header[0] = 0x45  # IPv4, IHL = 5 (20-byte header)
    header[2:4] = total_len.to_bytes(2, "big")
    return bytes(header) + bytes([fill]) * (total_len - 20)


def extract_packets(acc: bytearray):
    """Mirror of the Kotlin upstreamLoop splitting logic (uses the IPv4 total-length field)."""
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


def main() -> int:
    client = PacketCrypto(PASSWORD)   # stands in for the Android app side
    server = PacketCrypto(PASSWORD)   # server.py side
    wrong = PacketCrypto("wrong-password")

    # 1) Packet splitting: two full packets + a partial third in the buffer
    p1 = make_ip_packet(60, 1)
    p2 = make_ip_packet(40, 2)
    p3 = make_ip_packet(50, 3)
    acc = bytearray(p1 + p2 + p3[:10])
    got = extract_packets(acc)
    assert got == [p1, p2], "split #1 failed"
    assert bytes(acc) == p3[:10], "leftover bytes wrong"
    acc += p3[10:]
    assert extract_packets(acc) == [p3], "split #2 failed"
    print("PASS  packet splitting (two packets + partial third)")

    # 2) UDP loopback round-trip: request phone->server, reply server->phone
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
        plain = server.decrypt(data)
        result["request_plain"] = plain
        srv.sendto(server.encrypt(reply_packet), addr)

    t = threading.Thread(target=serve_once, daemon=True)
    t.start()
    cli.sendto(client.encrypt(p1), ("127.0.0.1", port))
    data, _ = cli.recvfrom(65535)
    t.join(5)
    srv.close()
    cli.close()

    assert result.get("request_plain") == p1, "server could not decrypt the request"
    print("PASS  phone -> server encrypted UDP packet decrypts correctly")

    reply_plain = client.decrypt(data)
    assert reply_plain == reply_packet, "phone could not decrypt the reply"
    print("PASS  server -> phone encrypted UDP reply decrypts correctly")

    # 3) Wrong password must be rejected
    assert wrong.decrypt(data) is None
    print("PASS  wrong password is rejected")

    print("\nAll local tests passed. The tunnel protocol works.")
    print("Real-world test still needs: VPS server + Android APK (see VPN_BN.md).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
