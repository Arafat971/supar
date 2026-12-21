package com.suparvpn.app

import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import java.io.ByteArrayOutputStream
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.util.concurrent.atomic.AtomicLong

/** Simple shared state so MainActivity can poll status/timer/counters. */
object VpnState {
    @Volatile var running = false
    @Volatile var startedAt = 0L
    @Volatile var error: String? = null
    val upBytes = AtomicLong(0)
    val downBytes = AtomicLong(0)

    fun reset() {
        upBytes.set(0)
        downBytes.set(0)
        error = null
    }
}

/**
 * Real IP tunnel: reads raw IP packets from the Android TUN interface,
 * encrypts each packet with the logged-in user's key (AES-256-GCM) and sends
 * it over UDP to the Supar VPN server (vpn-server/server.py), which writes it
 * to its own TUN interface on a Linux VPS. Return traffic takes the reverse
 * path. Every datagram carries a small username header so the server knows
 * which user's key to use.
 *
 * IPv4 only for now: the TUN has a 0.0.0.0/0 route and no IPv6 route.
 */
class SuparVpnService : VpnService() {

    companion object {
        const val ACTION_STOP = "com.suparvpn.app.STOP"
        const val EXTRA_SERVER_IP = "server_ip"
        const val EXTRA_SERVER_PORT = "server_port"
        const val EXTRA_PASSPHRASE = "passphrase"
        const val EXTRA_USERNAME = "username"
        const val EXTRA_DNS = "dns_server"
    }

    private var tunFd: ParcelFileDescriptor? = null
    private var inputStream: FileInputStream? = null
    private var outputStream: FileOutputStream? = null
    private var socket: DatagramSocket? = null
    private var downstreamThread: Thread? = null

    @Volatile
    private var active = false

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (active) return START_NOT_STICKY

        val serverIp = intent?.getStringExtra(EXTRA_SERVER_IP) ?: ""
        val serverPort = intent?.getIntExtra(EXTRA_SERVER_PORT, 51820) ?: 51820
        val passphrase = intent?.getStringExtra(EXTRA_PASSPHRASE) ?: ""
        val username = intent?.getStringExtra(EXTRA_USERNAME) ?: ""
        val dnsServer = intent?.getStringExtra(EXTRA_DNS) ?: "1.1.1.1"

        if (serverIp.isBlank() || serverPort !in 1..65535 || username.isBlank() || passphrase.length < 6) {
            VpnState.error = "Server IP, username অথবা password ঠিকমতো দেওয়া হয়নি"
            stopSelf()
            return START_NOT_STICKY
        }

        VpnState.reset()
        Thread { runVpn(serverIp, serverPort, username, passphrase, dnsServer) }.start()
        return START_NOT_STICKY
    }

    private fun runVpn(serverIp: String, serverPort: Int, username: String, passphrase: String, dnsServer: String) {
        val crypto = PacketCrypto(username, passphrase)
        try {
            val address = InetAddress.getByName(serverIp)
            val udp = DatagramSocket()
            socket = udp
            // The VPN socket must be protected, otherwise its own traffic loops back into the TUN.
            if (!protect(udp)) {
                VpnState.error = "VPN socket তৈরি করা যায়নি"
                return
            }
            udp.connect(address, serverPort)

            val fd = Builder()
                .setSession("Supar VPN")
                .setMtu(1400)
                .addAddress("10.8.0.2", 24)
                .addRoute("0.0.0.0", 0)
                .addDnsServer(dnsServer)
                .establish()
            if (fd == null) {
                VpnState.error = "VPN চালু করা যায়নি — অন্য কোনো VPN চালু আছে কি?"
                return
            }
            tunFd = fd
            val input = FileInputStream(fd.fileDescriptor)
            val output = FileOutputStream(fd.fileDescriptor)
            inputStream = input
            outputStream = output

            active = true
            VpnState.running = true
            VpnState.startedAt = System.currentTimeMillis()

            downstreamThread = Thread({ downstreamLoop(udp, crypto, output) }, "supar-vpn-down")
                .apply { isDaemon = true; start() }

            // Runs on this thread until the tunnel ends.
            upstreamLoop(udp, crypto, input)
        } catch (e: Exception) {
            if (active) VpnState.error = e.message ?: "VPN ত্রুটি"
        } finally {
            shutdown()
        }
    }

    /** TUN -> server: read IP packets, split them by the IPv4 total-length field, encrypt and send. */
    private fun upstreamLoop(udp: DatagramSocket, crypto: PacketCrypto, input: FileInputStream) {
        val acc = ByteArrayOutputStream()
        val readBuf = ByteArray(65535)
        try {
            while (active) {
                val n = input.read(readBuf)
                if (n <= 0) break
                acc.write(readBuf, 0, n)
                while (true) {
                    val bytes = acc.toByteArray()
                    if (bytes.size < 20) break
                    val ihl = (bytes[0].toInt() and 0x0F) * 4
                    val totalLen = ((bytes[2].toInt() and 0xFF) shl 8) or (bytes[3].toInt() and 0xFF)
                    if (ihl < 20 || totalLen < ihl || totalLen > 65535) {
                        acc.reset()
                        break
                    }
                    if (bytes.size < totalLen) break
                    val packet = bytes.copyOfRange(0, totalLen)
                    acc.reset()
                    if (bytes.size > totalLen) acc.write(bytes, totalLen, bytes.size - totalLen)
                    val encrypted = crypto.encryptFrame(packet)
                    udp.send(DatagramPacket(encrypted, encrypted.size))
                    VpnState.upBytes.addAndGet(packet.size.toLong())
                }
            }
        } catch (e: Exception) {
            if (active) VpnState.error = e.message ?: "ডেটা পাঠাতে ত্রুটি"
        }
    }

    /** Server -> TUN: receive encrypted packets, decrypt, write raw IP packets back to the TUN. */
    private fun downstreamLoop(udp: DatagramSocket, crypto: PacketCrypto, output: FileOutputStream) {
        val buf = ByteArray(65535)
        val packet = DatagramPacket(buf, buf.size)
        try {
            while (active) {
                packet.length = buf.size
                udp.receive(packet)
                val plain = crypto.decryptFrame(packet.data.copyOf(packet.length)) ?: continue
                synchronized(output) {
                    output.write(plain)
                    output.flush()
                }
                VpnState.downBytes.addAndGet(plain.size.toLong())
            }
        } catch (e: Exception) {
            // Socket closed during shutdown lands here; only report while still active.
            if (active) VpnState.error = e.message ?: "ডেটা পেতে ত্রুটি"
        }
    }

    private fun shutdown() {
        active = false
        VpnState.running = false
        try { socket?.close() } catch (e: Exception) { }
        socket = null
        try { outputStream?.close() } catch (e: Exception) { }
        outputStream = null
        try { inputStream?.close() } catch (e: Exception) { }
        inputStream = null
        try { tunFd?.close() } catch (e: Exception) { }
        tunFd = null
    }

    override fun onDestroy() {
        shutdown()
        super.onDestroy()
    }

    override fun onRevoke() {
        shutdown()
        stopSelf()
        super.onRevoke()
    }
}
