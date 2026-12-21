package com.suparvpn.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.net.VpnService
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {

    companion object {
        private const val REQUEST_VPN_PERMISSION = 100
        private const val PREFS = "supar_vpn"
        private const val KEY_IP = "server_ip"
        private const val KEY_PORT = "server_port"
        private const val KEY_PASS = "passphrase"
    }

    private lateinit var statusText: TextView
    private lateinit var timerText: TextView
    private lateinit var trafficText: TextView
    private lateinit var errorText: TextView
    private lateinit var connectButton: Button
    private lateinit var ipInput: EditText
    private lateinit var portInput: EditText
    private lateinit var passInput: EditText

    private val handler = Handler(Looper.getMainLooper())
    private val updater = object : Runnable {
        override fun run() {
            refresh()
            handler.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(buildUi())
        loadSavedValues()
        refresh()
        handler.post(updater)
    }

    override fun onDestroy() {
        handler.removeCallbacks(updater)
        super.onDestroy()
    }

    // ---------- UI ----------

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun styleInput(input: EditText, hint: String, inputType: Int) {
        input.hint = hint
        input.inputType = inputType
        input.setTextColor(Color.WHITE)
        input.setHintTextColor(Color.rgb(148, 163, 184))
        input.textSize = 17f
        input.setPadding(dp(6), dp(10), dp(6), dp(10))
    }

    private fun buildUi(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(28), dp(36), dp(28), dp(28))
        }

        val title = TextView(this).apply {
            text = "Supar VPN"
            textSize = 30f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setTypeface(typeface, android.graphics.Typeface.BOLD)
        }
        root.addView(title)

        statusText = TextView(this).apply {
            textSize = 21f
            gravity = Gravity.CENTER
            setPadding(0, dp(28), 0, dp(4))
            setTypeface(typeface, android.graphics.Typeface.BOLD)
        }
        root.addView(statusText)

        timerText = TextView(this).apply {
            textSize = 16f
            setTextColor(Color.rgb(203, 213, 225))
            gravity = Gravity.CENTER
        }
        root.addView(timerText)

        trafficText = TextView(this).apply {
            textSize = 15f
            setTextColor(Color.rgb(148, 163, 184))
            gravity = Gravity.CENTER
            setPadding(0, dp(6), 0, 0)
        }
        root.addView(trafficText)

        connectButton = Button(this).apply {
            textSize = 20f
            setTextColor(Color.WHITE)
            setPadding(0, dp(14), 0, dp(14))
            setOnClickListener { onConnectClicked() }
        }
        val buttonParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { setMargins(0, dp(28), 0, dp(28)) }
        root.addView(connectButton, buttonParams)

        ipInput = EditText(this)
        styleInput(ipInput, "Server IP (যেমন: 123.45.67.89)", InputType.TYPE_CLASS_TEXT)
        root.addView(ipInput, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

        portInput = EditText(this)
        styleInput(portInput, "Port (সাধারণত: 51820)", InputType.TYPE_CLASS_NUMBER)
        root.addView(portInput, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

        passInput = EditText(this)
        styleInput(passInput, "Password (অন্তত ৬ অক্ষর)", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        root.addView(passInput, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

        errorText = TextView(this).apply {
            setTextColor(Color.rgb(248, 113, 113))
            textSize = 15f
            setPadding(0, dp(12), 0, 0)
        }
        root.addView(errorText)

        val note = TextView(this).apply {
            text = "Server IP আর একই password সার্ভারেও দিতে হবে।\nPassword শুধু এই ফোনেই থাকে — কাউকে পাঠাবে না।"
            setTextColor(Color.rgb(148, 163, 184))
            textSize = 14f
            setPadding(0, dp(20), 0, 0)
            gravity = Gravity.CENTER
        }
        root.addView(note)

        val scroll = ScrollView(this)
        scroll.setBackgroundColor(Color.rgb(15, 23, 42))
        scroll.addView(root)
        return scroll
    }

    // ---------- Behaviour ----------

    private fun loadSavedValues() {
        val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        ipInput.setText(prefs.getString(KEY_IP, ""))
        portInput.setText(prefs.getInt(KEY_PORT, 51820).toString())
        passInput.setText(prefs.getString(KEY_PASS, ""))
    }

    private fun onConnectClicked() {
        if (VpnState.running) {
            stopService(Intent(this, SuparVpnService::class.java))
            Toast.makeText(this, "বন্ধ করা হচ্ছে…", Toast.LENGTH_SHORT).show()
            return
        }
        val ip = ipInput.text.toString().trim()
        val port = portInput.text.toString().trim().toIntOrNull() ?: 51820
        val pass = passInput.text.toString()
        if (ip.isEmpty()) {
            Toast.makeText(this, "আগে Server IP লেখো", Toast.LENGTH_LONG).show()
            return
        }
        if (pass.length < 6) {
            Toast.makeText(this, "Password অন্তত ৬ অক্ষর দাও", Toast.LENGTH_LONG).show()
            return
        }
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_IP, ip)
            .putInt(KEY_PORT, port)
            .putString(KEY_PASS, pass)
            .apply()

        val permission = VpnService.prepare(this)
        if (permission != null) {
            startActivityForResult(permission, REQUEST_VPN_PERMISSION)
        } else {
            startVpnService(ip, port, pass)
        }
    }

    private fun startVpnService(ip: String, port: Int, pass: String) {
        val intent = Intent(this, SuparVpnService::class.java).apply {
            putExtra(SuparVpnService.EXTRA_SERVER_IP, ip)
            putExtra(SuparVpnService.EXTRA_SERVER_PORT, port)
            putExtra(SuparVpnService.EXTRA_PASSPHRASE, pass)
        }
        startService(intent)
        Toast.makeText(this, "Supar VPN চালু হচ্ছে…", Toast.LENGTH_SHORT).show()
        refresh()
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_VPN_PERMISSION && resultCode == RESULT_OK) {
            val ip = ipInput.text.toString().trim()
            val port = portInput.text.toString().trim().toIntOrNull() ?: 51820
            startVpnService(ip, port, passInput.text.toString())
        }
    }

    private fun refresh() {
        val running = VpnState.running
        statusText.text = if (running) "● চালু আছে" else "● বন্ধ আছে"
        statusText.setTextColor(if (running) Color.rgb(74, 222, 128) else Color.rgb(148, 163, 184))
        connectButton.text = if (running) "Disconnect (বন্ধ করো)" else "Connect (চালু করো)"
        connectButton.backgroundTintList = ColorStateList.valueOf(
            if (running) Color.rgb(220, 38, 38) else Color.rgb(22, 163, 74)
        )
        timerText.text = if (running) {
            "সময়: " + formatElapsed(System.currentTimeMillis() - VpnState.startedAt)
        } else {
            "সময়: 00:00"
        }
        trafficText.text = "Up: ${formatBytes(VpnState.upBytes.get())}   •   Down: ${formatBytes(VpnState.downBytes.get())}"
        errorText.text = VpnState.error ?: ""
    }

    private fun formatElapsed(ms: Long): String {
        val totalSec = (ms / 1000).toInt()
        val h = totalSec / 3600
        val m = (totalSec % 3600) / 60
        val s = totalSec % 60
        return if (h > 0) String.format("%d:%02d:%02d", h, m, s) else String.format("%02d:%02d", m, s)
    }

    private fun formatBytes(bytes: Long): String = when {
        bytes < 1024 -> "$bytes B"
        bytes < 1024 * 1024 -> String.format("%.1f KB", bytes / 1024.0)
        else -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
    }
}
