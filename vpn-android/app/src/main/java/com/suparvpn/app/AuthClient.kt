package com.suparvpn.app

import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Login client for the server's HTTP API (server.py, port 8080).
 * Flow: GET /api/challenge?user=... returns a one-time nonce, then the app
 * posts HMAC-SHA256(derivedKey, nonce) as proof. The password never travels
 * over the network. On success the server returns the account expiry date.
 */
object AuthClient {

    const val API_PORT = 8080

    class AuthException(message: String) : Exception(message)

    data class LoginResult(val username: String, val expiresAt: String)

    private const val TIMEOUT_MS = 8000

    fun login(serverIp: String, username: String, password: String): LoginResult {
        val base = "http://$serverIp:$API_PORT"
        val challenge = getJson("$base/api/challenge?user=${URLEncoder.encode(username, "UTF-8")}")
        val nonce = challenge.optString("nonce")
        if (nonce.isEmpty()) throw AuthException("Server theke nonce pawa jayni")

        val key = PacketCrypto.deriveKey(username, password)
        val proof = PacketCrypto.hmacHex(key, nonce)
        val body = JSONObject()
            .put("user", username)
            .put("nonce", nonce)
            .put("proof", proof)
            .toString()

        val (code, json) = postJson("$base/api/login", body)
        if (code != 200 || !json.optBoolean("ok")) {
            throw AuthException(json.optString("error", "Login hoyni (code $code)"))
        }
        return LoginResult(
            username = json.optString("username", username),
            expiresAt = json.optString("expires_at", "")
        )
    }

    /** Returns the server version string from /api/health. */
    fun health(serverIp: String): String {
        val json = getJson("http://$serverIp:$API_PORT/api/health")
        return json.optString("version", "?")
    }

    private fun getJson(url: String): JSONObject {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = TIMEOUT_MS
            readTimeout = TIMEOUT_MS
        }
        try {
            val code = conn.responseCode
            val text = readBody(conn, code)
            if (code != 200) {
                val err = runCatching { JSONObject(text).optString("error") }.getOrDefault("")
                throw AuthException(err.ifEmpty { "Server error (code $code)" })
            }
            return JSONObject(text)
        } catch (e: AuthException) {
            throw e
        } catch (e: IOException) {
            throw AuthException("Server e connect hoy nai — IP/port check koro")
        } finally {
            conn.disconnect()
        }
    }

    private fun postJson(url: String, body: String): Pair<Int, JSONObject> {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = TIMEOUT_MS
            readTimeout = TIMEOUT_MS
            doOutput = true
            setRequestProperty("Content-Type", "application/json")
        }
        try {
            conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val text = readBody(conn, code)
            val json = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
            return code to json
        } catch (e: IOException) {
            throw AuthException("Server e connect hoy nai — IP/port check koro")
        } finally {
            conn.disconnect()
        }
    }

    private fun readBody(conn: HttpURLConnection, code: Int): String {
        val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
        return stream.use { it.readBytes().toString(Charsets.UTF_8) }
    }
}
