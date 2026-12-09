package integraminds.screener.plugins

import android.Manifest
import android.annotation.SuppressLint
import android.net.Uri
import android.os.Bundle
import android.provider.CallLog
import android.telecom.TelecomManager
import android.telephony.TelephonyManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission

@CapacitorPlugin(
    name = "Call",
    permissions = [
        Permission(alias = "call", strings = [Manifest.permission.CALL_PHONE]),
        Permission(alias = "callLog", strings = [Manifest.permission.READ_CALL_LOG]),
        Permission(alias = "phoneState", strings = [Manifest.permission.READ_PHONE_STATE]),
        Permission(alias = "endCall", strings = [Manifest.permission.ANSWER_PHONE_CALLS]),
    ],
)
class CallPlugin : Plugin() {

    @SuppressLint("MissingPermission")
    @PluginMethod
    fun dial(call: PluginCall) {
        val number = call.getString("number") ?: return call.reject("Missing number")
        val extras = Bundle().apply {
            putBoolean(TelecomManager.EXTRA_START_CALL_WITH_SPEAKERPHONE, call.getBoolean("speaker", false)!!)
        }
        try {
            context.getSystemService(TelecomManager::class.java).placeCall(Uri.fromParts("tel", number, null), extras)
            call.resolve()
        } catch (e: SecurityException) {
            call.reject("Phone permission was not granted.")
        }
    }

    /** Hangs up the live phone call so End call in the app ends the real call straight away. */
    @Suppress("DEPRECATION")
    @SuppressLint("MissingPermission")
    @PluginMethod
    fun hangUp(call: PluginCall) {
        val ended = try {
            context.getSystemService(TelecomManager::class.java).endCall()
        } catch (e: SecurityException) {
            false
        } catch (e: UnsupportedOperationException) {
            false
        }
        call.resolve(JSObject().put("ended", ended))
    }

    @PluginMethod
    fun lastOutgoing(call: PluginCall) {
        val wanted = digits(call.getString("number") ?: "")
        val since = call.getLong("since") ?: 0L
        val result = JSObject().put("found", false)
        try {
            context.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(CallLog.Calls.NUMBER, CallLog.Calls.DATE, CallLog.Calls.DURATION),
                "${CallLog.Calls.TYPE} = ? AND ${CallLog.Calls.DATE} >= ?",
                arrayOf(CallLog.Calls.OUTGOING_TYPE.toString(), (since - 10_000).toString()),
                "${CallLog.Calls.DATE} DESC",
            )?.use { c ->
                while (c.moveToNext()) {
                    if (digits(c.getString(0) ?: "") != wanted) continue
                    result.put("found", true).put("date", c.getLong(1)).put("durationS", c.getLong(2))
                    break
                }
            }
            call.resolve(result)
        } catch (e: SecurityException) {
            call.reject("Call log permission was not granted.")
        }
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    fun callState(call: PluginCall) {
        val state = try {
            when (context.getSystemService(TelephonyManager::class.java).callState) {
                TelephonyManager.CALL_STATE_RINGING -> "ringing"
                TelephonyManager.CALL_STATE_OFFHOOK -> "offhook"
                else -> "idle"
            }
        } catch (e: SecurityException) {
            "offhook"
        }
        call.resolve(JSObject().put("state", state))
    }

    private fun digits(n: String) = n.filter(Char::isDigit).takeLast(10)
}
