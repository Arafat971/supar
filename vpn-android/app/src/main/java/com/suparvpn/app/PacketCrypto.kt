package com.suparvpn.app

import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * AES-256-GCM packet encryption shared with the Python server (vpn-server/server.py).
 *
 * Wire format of every UDP datagram:  [ 12-byte random nonce ][ ciphertext + 16-byte GCM tag ]
 * Key is derived from the user passphrase with PBKDF2-HMAC-SHA256 (same parameters on both sides),
 * so the passphrase must be identical in the app and on the server. Use ASCII passphrases.
 */
class PacketCrypto(passphrase: String) {

    private val key: SecretKeySpec = run {
        val salt = "supar-vpn-salt-v1".toByteArray(Charsets.UTF_8)
        val spec = PBEKeySpec(passphrase.toCharArray(), salt, 200_000, 256)
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        SecretKeySpec(factory.generateSecret(spec).encoded, "AES")
    }

    private val random = SecureRandom()

    fun encrypt(packet: ByteArray): ByteArray {
        val nonce = ByteArray(12).also { random.nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, nonce))
        val ciphertext = cipher.doFinal(packet)
        return nonce + ciphertext
    }

    /** Returns null when the datagram is truncated or the passphrase does not match. */
    fun decrypt(data: ByteArray): ByteArray? {
        if (data.size <= 12 + 16) return null
        return try {
            val nonce = data.copyOfRange(0, 12)
            val ciphertext = data.copyOfRange(12, data.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, nonce))
            cipher.doFinal(ciphertext)
        } catch (e: Exception) {
            null
        }
    }
}
