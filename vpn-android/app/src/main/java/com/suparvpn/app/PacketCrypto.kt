package com.suparvpn.app

import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Per-user AES-256-GCM packet encryption shared with the Python server
 * (vpn-server/server.py). The key is derived from the user's own password:
 * PBKDF2-HMAC-SHA256(password, salt = "supar-<username>", 200_000 iterations).
 * The same derived key is used for the login proof (see AuthClient).
 *
 * Wire format of every UDP datagram:
 *   [1-byte username length][username bytes][12-byte nonce][ciphertext + 16-byte GCM tag]
 * The username header tells the server which user's key to decrypt with.
 */
class PacketCrypto(username: String, passphrase: String) {

    private val usernameBytes: ByteArray = username.toByteArray(Charsets.UTF_8).copyOfRange(0, 32)
    private val key: SecretKeySpec = SecretKeySpec(deriveKey(username, passphrase), "AES")
    private val random = SecureRandom()

    fun encryptFrame(packet: ByteArray): ByteArray {
        val nonce = ByteArray(12).also { random.nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, nonce))
        val ciphertext = cipher.doFinal(packet)
        return byteArrayOf(usernameBytes.size.toByte()) + usernameBytes + nonce + ciphertext
    }

    /** Returns null when the frame is not for this user, truncated, or undecryptable. */
    fun decryptFrame(data: ByteArray): ByteArray? {
        if (data.size < 1 + 12 + 16) return null
        val n = data[0].toInt() and 0xFF
        if (n == 0 || n > 32 || data.size < 1 + n + 12 + 16) return null
        val headerUser = data.copyOfRange(1, 1 + n)
        if (!headerUser.contentEquals(usernameBytes)) return null
        val nonce = data.copyOfRange(1 + n, 1 + n + 12)
        val ciphertext = data.copyOfRange(1 + n + 12, data.size)
        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, nonce))
            cipher.doFinal(ciphertext)
        } catch (e: Exception) {
            null
        }
    }

    companion object {
        fun deriveKey(username: String, passphrase: String): ByteArray {
            val salt = "supar-$username".toByteArray(Charsets.UTF_8)
            val spec = PBEKeySpec(passphrase.toCharArray(), salt, 200_000, 256)
            val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            return factory.generateSecret(spec).encoded
        }

        fun hmacHex(key: ByteArray, message: String): String {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(key, "HmacSHA256"))
            return mac.doFinal(message.toByteArray(Charsets.UTF_8))
                .joinToString("") { "%02x".format(it.toInt() and 0xFF) }
        }
    }
}
