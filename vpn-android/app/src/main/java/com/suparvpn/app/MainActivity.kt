package com.suparvpn.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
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
import android.widget.CheckBox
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
        private const val KEY_USER = "username"
        private const val KEY_PASS = "passphrase"
        private const val KEY_COUNT = "profiles_count"

        private const val COLOR_BG = 0xFFF7FBF7.toInt()
        private const val COLOR_CARD = 0xFFFFFFFF.toInt()
        private const val COLOR_GREEN = 0xFF16A34A.toInt()
        private const val COLOR_GREEN_DARK = 0xFF14532D.toInt()
        private const val COLOR_GREY = 0xFF6B7280.toInt()
        private const val COLOR_RED = 0xFFDC2626.toInt()
        private const val COLOR_LINE = 0xFFBBF7D0.toInt()
    }

    private data class ServerProfile(
        var name: String, var ip: String, var port: Int, var user: String, var pass: String
    )

    private lateinit var upText: TextView
    private lateinit var downText: TextView
    private lateinit var statusText: TextView
    private lateinit var infoText: TextView
    private lateinit var accountText: TextView
    private lateinit var startButton: Button
    private lateinit var serverSpinner: Spinner
    private lateinit var networkText: TextView
    private lateinit var dnsCheck: CheckBox
    private lateinit var ipInput: EditText
    private lateinit var portInput: EditText
    private lateinit var userInput: EditText
    private lateinit var passInput: EditText
    private lateinit var errorText: TextView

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

    // ---------- UI helpers ----------

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun roundedBg(color: Int, radiusDp: Int, strokeColor: Int? = null, strokeDp: Int = 2): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setColor(color)
            if (strokeColor != null) setStroke(dp(strokeDp), strokeColor)
        }
    }

    private fun matchParams(): LinearLayout.LayoutParams =
        LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)

    private fun fieldParams(topDp: Int): LinearLayout.LayoutParams =
        matchParams().apply { setMargins(0, dp(topDp), 0, 0) }

    private fun styleInput(input: EditText, hint: String, inputType: Int) {
        input.hint = hint
        input.inputType = inputType
        input.setTextColor(Color.rgb(17, 24, 39))
        input.setHintTextColor(Color.GRAY)
        input.textSize = 16f
        input.setPadding(dp(14), dp(12), dp(14), dp(12))
        input.background = roundedBg(COLOR_CARD, 14, COLOR_LINE, 1)
    }

    private fun sectionLabel(text: String): TextView {
        return TextView(this).apply {
            this.text = text
            textSize = 12f
            setTextColor(COLOR_GREEN)
            setTypeface(typeface, Typeface.BOLD)
        }
    }

    private fun navButton(label: String, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            textSize = 12f
            setTextColor(COLOR_GREEN_DARK)
            setTypeface(typeface, Typeface.BOLD)
            minimumWidth = 0
            background = roundedBg(COLOR_CARD, 12, COLOR_GREEN, 1)
            setOnClickListener { onClick() }
        }
    }

    private fun buildUi(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(20), dp(16), dp(20), dp(20))
        }

        val topRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val buildText = TextView(this).apply {
            text = "Supar Build: 20"
            textSize = 11f
            setTextColor(COLOR_GREY)
        }
        topRow.addView(buildText, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val menuText = TextView(this).apply {
            text = "•••"
            textSize = 16f
            setTextColor(COLOR_GREY)
            gravity = Gravity.END
        }
        topRow.addView(menuText)
        root.addView(topRow, matchParams())

        val logo = ImageView(this).apply {
            setImageResource(R.drawable.ic_launcher_foreground)
            contentDescription = "Supar VPN logo"
        }
        val logoParams = LinearLayout.LayoutParams(dp(84), dp(84)).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            setMargins(0, dp(8), 0, 0)
        }
        root.addView(logo, logoParams)

        val trafficRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(14), 0, 0)
        }
        upText = TextView(this).apply {
            textSize = 14f
            setTextColor(COLOR_GREEN_DARK)
            setTypeface(typeface, Typeface.BOLD)
        }
        trafficRow.addView(upText, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        downText = TextView(this).apply {
            textSize = 14f
            setTextColor(COLOR_GREEN_DARK)
            setTypeface(typeface, Typeface.BOLD)
            gravity = Gravity.END
        }
        trafficRow.addView(downText, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(trafficRow, matchParams())

        statusText = TextView(this).apply {
            textSize = 24f
            gravity = Gravity.CENTER
            setTypeface(typeface, Typeface.BOLD)
            setPadding(0, dp(8), 0, 0)
        }
        root.addView(statusText, matchParams())

        infoText = TextView(this).apply {
            textSize = 12f
            setTextColor(COLOR_GREY)
            gravity = Gravity.CENTER
        }
        root.addView(infoText, matchParams())

        accountText = TextView(this).apply {
            text = "Account: —"
            textSize = 13f
            setTextColor(COLOR_GREEN_DARK)
            gravity = Gravity.CENTER
            setPadding(0, dp(6), 0, 0)
        }
        root.addView(accountText, matchParams())

        startButton = Button(this).apply {
            textSize = 20f
            setTypeface(typeface, Typeface.BOLD)
            minimumWidth = 0
            minimumHeight = 0
            setPadding(dp(8), dp(8), dp(8), dp(8))
            setOnClickListener { onConnectClicked() }
        }
        val startParams = LinearLayout.LayoutParams(dp(172), dp(172)).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            setMargins(0, dp(22), 0, dp(22))
        }
        root.addView(startButton, startParams)

        root.addView(sectionLabel("LOCATION"))
        serverSpinner = Spinner(this).apply {
            setPadding(dp(10), dp(8), dp(10), dp(8))
            background = roundedBg(COLOR_CARD, 14, COLOR_GREEN, 2)
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(parent: AdapterView<*>, view: View?, position: Int, id: Long) {
                    if (position == lastProfilePos) return
                    lastProfilePos = position
                    applyProfile(position)
                }
                override fun onNothingSelected(parent: AdapterView<*>) {}
            }
        }
        root.addView(serverSpinner, fieldParams(4))

        val networkLabel = sectionLabel("NETWORK")
        val networkLabelParams = fieldParams(14)
        root.addView(networkLabel, networkLabelParams)

        networkText = TextView(this).apply {
            textSize = 15f
            setTextColor(Color.rgb(17, 24, 39))
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = roundedBg(COLOR_CARD, 14, COLOR_GREEN, 2)
            maxLines = 2
        }
        root.addView(networkText, fieldParams(4))

        dnsCheck = CheckBox(this).apply {
            text = "DNS (Default 1.1.1.1)"
            textSize = 15f
            setTextColor(Color.rgb(17, 24, 39))
            isChecked = true
        }
        root.addView(dnsCheck, fieldParams(6))

        val settingsTitle = TextView(this).apply {
            text = "SERVER SETTINGS"
            textSize = 15f
            setTextColor(COLOR_GREEN)
            setTypeface(typeface, Typeface.BOLD)
        }
        root.addView(settingsTitle, fieldParams(18))

        ipInput = EditText(this)
        styleInput(ipInput, "Server IP (যেমন: 123.45.67.89)", InputType.TYPE_CLASS_TEXT)
        root.addView(ipInput, fieldParams(10))

        portInput = EditText(this)
        styleInput(portInput, "Port (সাধারণত: 51820)", InputType.TYPE_CLASS_NUMBER)
        root.addView(portInput, fieldParams(10))

        userInput = EditText(this)
        styleInput(userInput, "Username", InputType.TYPE_CLASS_TEXT)
        root.addView(userInput, fieldParams(10))

        passInput = EditText(this)
        styleInput(
            passInput, "Password (অন্তত ৬ অক্ষর)",
            InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        )
        root.addView(passInput, fieldParams(10))

        val saveButton = Button(this).apply {
            text = "এই Server সেভ করো"
            textSize = 16f
            setTextColor(Color.WHITE)
            background = roundedBg(COLOR_GREEN, 14)
            setOnClickListener { saveCurrentProfile() }
        }
        root.addView(saveButton, fieldParams(14))

        errorText = TextView(this).apply {
            setTextColor(COLOR_RED)
            textSize = 15f
            setPadding(0, dp(12), 0, 0)
        }
        root.addView(errorText, matchParams())

        val note = TextView(this).apply {
            text = "প্রথমে Server IP + Username + Password দিয়ে Login হবে,\nতারপর VPN চালু হবে। Password কাউকে পাঠাবে না।"
            setTextColor(COLOR_GREY)
            textSize = 13f
            setPadding(0, dp(16), 0, 0)
            gravity = Gravity.CENTER
        }
        root.addView(note, matchParams())

        val nav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(18), 0, 0)
        }
        val navStates = listOf("UPDATES", "ADMIN", "TOOLS", "EXIT")
        navStates.forEachIndexed { index, label ->
            val b = navButton(label) { onNavClicked(label) }
            val p = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            if (index > 0) p.leftMargin = dp(8)
            nav.addView(b, p)
        }
        root.addView(nav, matchParams())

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
                    user = prefs.getString("p${i}_user", "") ?: "",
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
                    user = prefs.getString(KEY_USER, "") ?: "",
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
            editor.putString("p${i}_user", p.user)
            editor.putString("p${i}_pass", p.pass)
        }
        editor.apply()
    }

    private fun buildServerSpinner() {
        val adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, profiles.map { it.name })
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        serverSpinner.adapter = adapter
        updateNetworkText()
    }

    private fun updateNetworkText() {
        val p = profiles.getOrNull(serverSpinner.selectedItemPosition) ?: profiles.firstOrNull() ?: return
        networkText.text = if (p.ip.isBlank()) p.name else "${p.name} — ${p.ip}:${p.port}"
    }

    private fun applyProfile(position: Int) {
        val p = profiles.getOrNull(position) ?: return
        ipInput.setText(p.ip)
        portInput.setText(p.port.toString())
        userInput.setText(p.user)
        passInput.setText(p.pass)
        updateNetworkText()
    }

    private fun saveCurrentProfile() {
        val ip = ipInput.text.toString().trim()
        val port = portInput.text.toString().trim().toIntOrNull() ?: 51820
        val user = userInput.text.toString().trim()
        val pass = passInput.text.toString()
        if (ip.isEmpty()) {
            Toast.makeText(this, "আগে Server IP লেখো", Toast.LENGTH_LONG).show()
            return
        }
        val existing = profiles.indexOfFirst { it.ip == ip && it.port == port }
        val index: Int
        if (existing >= 0) {
            profiles[existing].user = user
            profiles[existing].pass = pass
            index = existing
        } else {
            profiles.add(ServerProfile("Server ${profiles.size}", ip, port, user, pass))
            index = profiles.lastIndex
        }
        persistProfiles()
        buildServerSpinner()
        serverSpinner.setSelection(index)
        lastProfilePos = index
        updateNetworkText()
        Toast.makeText(this, "Server সেভ হয়েছে", Toast.LENGTH_SHORT).show()
    }

    // ---------- Bottom navigation ----------

    private fun onNavClicked(action: String) {
        val ip = ipInput.text.toString().trim()
        when (action) {
            "UPDATES" -> {
                if (ip.isEmpty()) {
                    Toast.makeText(this, "আগে Server IP লেখো", Toast.LENGTH_LONG).show()
                    return
                }
                Thread {
                    try {
                        val version = AuthClient.health(ip)
                        runOnUiThread {
                            Toast.makeText(this, "Server version: $version • App: 2.0", Toast.LENGTH_LONG).show()
                        }
                    } catch (e: Exception) {
                        runOnUiThread {
                            Toast.makeText(this, "Server offline — IP check koro", Toast.LENGTH_LONG).show()
                        }
                    }
                }.start()
            }
            "ADMIN" -> {
                if (ip.isEmpty()) {
                    Toast.makeText(this, "আগে Server IP লেখো", Toast.LENGTH_LONG).show()
                    return
                }
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("http://$ip:${AuthClient.API_PORT}/admin.html")))
            }
            "TOOLS" -> {
                val port = portInput.text.toString().trim().ifEmpty { "51820" }
                Toast.makeText(
                    this,
                    "Server: ${ip.ifEmpty { "—" }}:$port\nAPI/Admin: ${ip.ifEmpty { "—" }}:${AuthClient.API_PORT}\nUp: ${formatBytes(VpnState.upBytes.get())} • Down: ${formatBytes(VpnState.downBytes.get())}",
                    Toast.LENGTH_LONG
                ).show()
            }
            "EXIT" -> {
                if (VpnState.running) stopService(Intent(this, SuparVpnService::class.java))
                finish()
            }
        }
    }

    // ---------- Connect / login flow ----------

    private fun loadSavedValues() {
        val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (ipInput.text.isEmpty()) ipInput.setText(prefs.getString(KEY_IP, ""))
        if (userInput.text.isEmpty()) userInput.setText(prefs.getString(KEY_USER, ""))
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
        val user = userInput.text.toString().trim()
        val pass = passInput.text.toString()
        if (ip.isEmpty()) {
            Toast.makeText(this, "আগে Server IP লেখো", Toast.LENGTH_LONG).show()
            return
        }
        if (user.isEmpty()) {
            Toast.makeText(this, "Username দাও", Toast.LENGTH_LONG).show()
            return
        }
        if (pass.length < 6) {
            Toast.makeText(this, "Password অন্তত ৬ অক্ষর দাও", Toast.LENGTH_LONG).show()
            return
        }
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_IP, ip)
            .putInt(KEY_PORT, port)
            .putString(KEY_USER, user)
            .putString(KEY_PASS, pass)
            .apply()

        Toast.makeText(this, "Login হচ্ছে…", Toast.LENGTH_SHORT).show()
        Thread {
            try {
                val result = AuthClient.login(ip, user, pass)
                runOnUiThread {
                    accountText.text = "Account Expiry: ${result.expiresAt}"
                    proceedToVpn(ip, port, user, pass)
                }
            } catch (e: Exception) {
                runOnUiThread {
                    errorText.text = e.message ?: "Login hoyni"
                    Toast.makeText(this, e.message ?: "Login hoyni", Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }

    private fun proceedToVpn(ip: String, port: Int, user: String, pass: String) {
        val permission = VpnService.prepare(this)
        if (permission != null) {
            startActivityForResult(permission, REQUEST_VPN_PERMISSION)
        } else {
            startVpnService(ip, port, user, pass)
        }
    }

    private fun startVpnService(ip: String, port: Int, user: String, pass: String) {
        val intent = Intent(this, SuparVpnService::class.java).apply {
            putExtra(SuparVpnService.EXTRA_SERVER_IP, ip)
            putExtra(SuparVpnService.EXTRA_SERVER_PORT, port)
            putExtra(SuparVpnService.EXTRA_USERNAME, user)
            putExtra(SuparVpnService.EXTRA_PASSPHRASE, pass)
            putExtra(SuparVpnService.EXTRA_DNS, if (dnsCheck.isChecked) "1.1.1.1" else "8.8.8.8")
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
            startVpnService(
                ip, port,
                userInput.text.toString().trim(),
                passInput.text.toString()
            )
        }
    }

    private fun refresh() {
        val running = VpnState.running
        statusText.text = if (running) "Connected" else "Disconnected"
        statusText.setTextColor(if (running) COLOR_GREEN else COLOR_RED)

        val user = userInput.text.toString().trim()
        val duration = if (running) formatElapsed(System.currentTimeMillis() - VpnState.startedAt) else "00:00"
        infoText.text = "Supar Build: 20 | Config: ${user.ifEmpty { "Guest" }} | VPN Duration: $duration"

        startButton.text = if (running) "STOP" else "START"
        startButton.setTextColor(if (running) COLOR_RED else COLOR_GREEN)
        startButton.background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(Color.WHITE)
            setStroke(dp(6), if (running) COLOR_RED else COLOR_GREEN)
        }

        upText.text = "Up: ${formatBytes(VpnState.upBytes.get())}"
        downText.text = "Down: ${formatBytes(VpnState.downBytes.get())}"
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
