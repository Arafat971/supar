package com.suparvpn.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.VpnService
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {

    companion object {
        private const val REQUEST_VPN_PERMISSION = 100
        private const val PREFS = "supar_vpn"
        private const val KEY_IP = "server_ip"
        private const val KEY_PORT = "server_port"
        private const val KEY_PASS = "passphrase"
        private const val KEY_COUNT = "profiles_count"

        private const val COLOR_BG = 0xFF0B1220.toInt()
        private const val COLOR_GREEN = 0xFF16A34A.toInt()
        private const val COLOR_RED = 0xFFDC2626.toInt()
        private const val COLOR_GREY = 0xFF64748B.toInt()
        private const val COLOR_CARD = 0xFF16233B.toInt()
    }

    private data class ServerProfile(var name: String, var ip: String, var port: Int, var pass: String)

    private lateinit var statusPill: TextView
    private lateinit var timerText: TextView
    private lateinit var trafficText: TextView
    private lateinit var errorText: TextView
    private lateinit var connectButton: Button
    private lateinit var serverSpinner: Spinner
    private lateinit var ipInput: EditText
    private lateinit var portInput: EditText
    private lateinit var passInput: EditText

    private var profiles: MutableList<ServerProfile> = mutableListOf()
    private var lastProfilePos = 0

    private val handler = Handler(Looper.getMainLooper())
    private val updater = object : Runnable {
        override fun run() {
            refresh()
            handler.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        profiles = loadProfiles()
        setContentView(buildUi())
        buildServerSpinner()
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

    private fun roundedBg(color: Int, radiusDp: Int): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setColor(color)
        }
    }

    private fun styleInput(input: EditText, hint: String, inputType: Int) {
        input.hint = hint
        input.inputType = inputType
        input.setTextColor(Color.WHITE)
        input.setHintTextColor(Color.rgb(148, 163, 184))
        input.textSize = 17f
        input.setPadding(dp(14), dp(12), dp(14), dp(12))
        input.background = roundedBg(COLOR_CARD, 14)
    }

    private fun fieldParams(topDp: Int): LinearLayout.LayoutParams {
        return LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { setMargins(0, dp(topDp), 0, 0) }
    }

    private fun buildUi(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(24), dp(28), dp(24), dp(28))
        }

        val logo = ImageView(this).apply {
            setImageResource(R.drawable.ic_launcher_foreground)
            contentDescription = "Supar VPN logo"
        }
        root.addView(logo, LinearLayout.LayoutParams(dp(92), dp(92)))

        val title = TextView(this).apply {
            text = "SUPAR TUNNEL VPN"
            textSize = 22f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setTypeface(typeface, Typeface.BOLD)
            setPadding(0, dp(10), 0, 0)
        }
        root.addView(title)

        statusPill = TextView(this).apply {
            textSize = 17f
            gravity = Gravity.CENTER
            setTypeface(typeface, Typeface.BOLD)
            setPadding(dp(26), dp(10), dp(26), dp(10))
        }
        val pillParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { setMargins(0, dp(18), 0, 0) }
        root.addView(statusPill, pillParams)

        timerText = TextView(this).apply {
            textSize = 16f
            setTextColor(Color.rgb(203, 213, 225))
            gravity = Gravity.CENTER
            setPadding(0, dp(12), 0, 0)
        }
        root.addView(timerText)

        trafficText = TextView(this).apply {
            textSize = 15f
            setTextColor(Color.rgb(148, 163, 184))
            gravity = Gravity.CENTER
            setPadding(0, dp(4), 0, 0)
        }
        root.addView(trafficText)

        connectButton = Button(this).apply {
            textSize = 19f
            setTextColor(Color.WHITE)
            setTypeface(typeface, Typeface.BOLD)
            minimumWidth = 0
            minimumHeight = 0
            setPadding(dp(8), dp(8), dp(8), dp(8))
            setOnClickListener { onConnectClicked() }
        }
        val buttonParams = LinearLayout.LayoutParams(dp(168), dp(168)).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            setMargins(0, dp(26), 0, dp(26))
        }
        root.addView(connectButton, buttonParams)

        val serverLabel = TextView(this).apply {
            text = "Server বেছে নাও / সেভ করো"
            setTextColor(Color.rgb(203, 213, 225))
            textSize = 15f
            setTypeface(typeface, Typeface.BOLD)
        }
        root.addView(serverLabel)

        serverSpinner = Spinner(this).apply {
            setPadding(dp(10), dp(8), dp(10), dp(8))
            background = roundedBg(COLOR_CARD, 14)
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(parent: AdapterView<*>, view: View?, position: Int, id: Long) {
                    if (position == lastProfilePos) return
                    lastProfilePos = position
                    applyProfile(position)
                }
                override fun onNothingSelected(parent: AdapterView<*>) {}
            }
        }
        root.addView(serverSpinner, fieldParams(8))

        ipInput = EditText(this)
        styleInput(ipInput, "Server IP (যেমন: 123.45.67.89)", InputType.TYPE_CLASS_TEXT)
        root.addView(ipInput, fieldParams(12))

        portInput = EditText(this)
        styleInput(portInput, "Port (সাধারণত: 51820)", InputType.TYPE_CLASS_NUMBER)
        root.addView(portInput, fieldParams(12))

        passInput = EditText(this)
        styleInput(
            passInput, "Password (অন্তত ৬ অক্ষর)",
            InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        )
        root.addView(passInput, fieldParams(12))

        val saveButton = Button(this).apply {
            text = "এই Server সেভ করো"
            textSize = 16f
            setTextColor(Color.WHITE)
            background = roundedBg(COLOR_GREY, 14)
            setOnClickListener { saveCurrentProfile() }
        }
        root.addView(saveButton, fieldParams(14))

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
            setPadding(0, dp(18), 0, 0)
            gravity = Gravity.CENTER
        }
        root.addView(note)

        val scroll = ScrollView(this)
        scroll.setBackgroundColor(COLOR_BG)
        scroll.addView(root)
        return scroll
    }

    // ---------- Server profiles ----------

    private fun loadProfiles(): MutableList<ServerProfile> {
        val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val count = prefs.getInt(KEY_COUNT, 0)
        val list = mutableListOf<ServerProfile>()
        for (i in 0 until count) {
            list.add(
                ServerProfile(
                    name = prefs.getString("p${i}_name", "Server ${i + 1}") ?: "Server ${i + 1}",
                    ip = prefs.getString("p${i}_ip", "") ?: "",
                    port = prefs.getInt("p${i}_port", 51820),
                    pass = prefs.getString("p${i}_pass", "") ?: ""
                )
            )
        }
        if (list.isEmpty()) {
            list.add(
                ServerProfile(
                    name = "My Server",
                    ip = prefs.getString(KEY_IP, "") ?: "",
                    port = prefs.getInt(KEY_PORT, 51820),
                    pass = prefs.getString(KEY_PASS, "") ?: ""
                )
            )
        }
        return list
    }

    private fun persistProfiles() {
        val editor = getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        editor.putInt(KEY_COUNT, profiles.size)
        profiles.forEachIndexed { i, p ->
            editor.putString("p${i}_name", p.name)
            editor.putString("p${i}_ip", p.ip)
            editor.putInt("p${i}_port", p.port)
            editor.putString("p${i}_pass", p.pass)
        }
        editor.apply()
    }

    private fun buildServerSpinner() {
        val names = profiles.map { profile ->
            if (profile.ip.isBlank()) profile.name else "${profile.name} (${profile.ip})"
        }
        val adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, names)
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        serverSpinner.adapter = adapter
    }

    private fun applyProfile(position: Int) {
        val p = profiles.getOrNull(position) ?: return
        ipInput.setText(p.ip)
        portInput.setText(p.port.toString())
        passInput.setText(p.pass)
    }

    private fun saveCurrentProfile() {
        val ip = ipInput.text.toString().trim()
        val port = portInput.text.toString().trim().toIntOrNull() ?: 51820
        val pass = passInput.text.toString()
        if (ip.isEmpty()) {
            Toast.makeText(this, "আগে Server IP লেখো", Toast.LENGTH_LONG).show()
            return
        }
        val existing = profiles.indexOfFirst { it.ip == ip && it.port == port }
        val index: Int
        if (existing >= 0) {
            profiles[existing].pass = pass
            index = existing
        } else {
            profiles.add(ServerProfile("Server ${profiles.size}", ip, port, pass))
            index = profiles.lastIndex
        }
        persistProfiles()
        buildServerSpinner()
        serverSpinner.setSelection(index)
        lastProfilePos = index
        Toast.makeText(this, "Server সেভ হয়েছে", Toast.LENGTH_SHORT).show()
    }

    // ---------- Behaviour ----------

    private fun loadSavedValues() {
        val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (ipInput.text.isEmpty()) ipInput.setText(prefs.getString(KEY_IP, ""))
        if (passInput.text.isEmpty()) passInput.setText(prefs.getString(KEY_PASS, ""))
        if (portInput.text.isEmpty()) portInput.setText(prefs.getInt(KEY_PORT, 51820).toString())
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
        statusPill.text = if (running) "● CONNECTED" else "● NOT CONNECTED"
        statusPill.setTextColor(Color.WHITE)
        statusPill.background = roundedBg(if (running) COLOR_GREEN else COLOR_GREY, 24)
        connectButton.text = if (running) "DISCONNECT" else "CONNECT"
        connectButton.background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(if (running) COLOR_RED else COLOR_GREEN)
        }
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
