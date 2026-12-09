package integraminds.screener.plugins

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.Settings
import androidx.activity.result.ActivityResult
import androidx.documentfile.provider.DocumentFile
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit

@CapacitorPlugin(
    name = "Recorder",
    permissions = [
        Permission(alias = "microphone", strings = [Manifest.permission.RECORD_AUDIO]),
        Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS]),
    ],
)
class RecorderPlugin : Plugin() {
    private var currentPath: String? = null

    @PluginMethod
    fun start(call: PluginCall) {
        val path = call.getString("path") ?: return call.reject("Missing path")
        val ready = CompletableFuture<Unit>()
        RecorderService.started = ready
        val intent = Intent(context, RecorderService::class.java).putExtra(RecorderService.EXTRA_PATH, path)
        Thread {
            try {
                context.startForegroundService(intent)
                ready.get(5, TimeUnit.SECONDS)
                currentPath = path
                call.resolve(JSObject().put("startedAt", System.currentTimeMillis()))
            } catch (e: Exception) {
                context.stopService(intent)
                val cause = (e as? ExecutionException)?.cause ?: e
                call.reject("Could not start recording: ${cause.message}")
            }
        }.start()
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        val done = CountDownLatch(1)
        RecorderService.stopped = done
        val wasRunning = context.stopService(Intent(context, RecorderService::class.java))
        val path = currentPath
        currentPath = null
        Thread {
            if (wasRunning) done.await(5, TimeUnit.SECONDS)
            val ok = path != null && File(context.filesDir, path).length() > 1024
            val result = JSObject().put("silentS", RecorderService.lastSilentSeconds).put("source", RecorderService.lastSource)
            call.resolve(if (ok) result.put("path", path) else result)
        }.start()
    }

    @PluginMethod
    fun compress(call: PluginCall) {
        val path = call.getString("path") ?: return call.reject("Missing path")
        // Groq takes these as they are; anything else (WAV, AMR, 3GP, raw AAC) is re-encoded to a small .m4a.
        if (path.substringAfterLast('.').lowercase() in UPLOADABLE) return call.resolve(JSObject().put("path", path))
        val out = path.substringBeforeLast('.') + ".upload.m4a"
        Thread {
            try {
                val src = File(context.filesDir, path)
                val dst = File(context.filesDir, out)
                if (!dst.exists() || dst.lastModified() < src.lastModified()) AudioEncoder.encode(AudioDecoder.decode(src) {}, dst)
                call.resolve(JSObject().put("path", out))
            } catch (e: Exception) {
                call.reject("Could not compress the recording: ${e.message}")
            }
        }.start()
    }

    @PluginMethod
    fun remind(call: PluginCall) {
        val manager = context.getSystemService(NotificationManager::class.java)
        if (call.getBoolean("show", false) != true) {
            manager.cancel(REMINDER_ID)
            return call.resolve()
        }
        manager.createNotificationChannel(NotificationChannel(REMINDER_CHANNEL, "Record reminder", NotificationManager.IMPORTANCE_HIGH))
        val notification = Notification.Builder(context, REMINDER_CHANNEL)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle(call.getString("title", "Tap Record on the call screen"))
            .setContentText(call.getString("text", "Screening Desk transcribes your phone's recording after the call."))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setTimeoutAfter(10 * 60_000L)
            .build()
        manager.notify(REMINDER_ID, notification)
        call.resolve()
    }

    @PluginMethod
    fun callAudioAccess(call: PluginCall) {
        call.resolve(JSObject().put("enabled", CallAudioService.enabled(context)))
    }

    @PluginMethod
    fun openCallAudioSettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openAppInfo(call: PluginCall) {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun pickFolder(call: PluginCall) {
        startActivityForResult(call, Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), "folderPicked")
    }

    @ActivityCallback
    private fun folderPicked(call: PluginCall, result: ActivityResult) {
        val uri = result.data?.data ?: return call.reject("No folder chosen")
        context.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        val name = DocumentFile.fromTreeUri(context, uri)?.name ?: uri.lastPathSegment ?: "Folder"
        call.resolve(JSObject().put("uri", uri.toString()).put("name", name))
    }

    @PluginMethod
    fun findRecording(call: PluginCall) {
        val folder = call.getString("folder") ?: return call.reject("Missing folder")
        val since = call.getLong("since") ?: 0L
        val until = call.getLong("until") ?: System.currentTimeMillis()
        val target = call.getString("path") ?: return call.reject("Missing path")
        Thread {
            try {
                copyNewest(call, folder, since, until, target)
            } catch (e: Exception) {
                call.reject("Could not read the recorder folder: ${e.message}")
            }
        }.start()
    }

    private fun copyNewest(call: PluginCall, folder: String, since: Long, until: Long, target: String) {
        val root = DocumentFile.fromTreeUri(context, Uri.parse(folder))
        if (root == null || !root.canRead()) return call.reject("The recorder folder is no longer accessible. Choose it again in Settings.")
        var found: DocumentFile? = null
        for (attempt in 0 until 6) {
            found = newestAudio(root, since - 5_000, until + 120_000)
            if (found != null) break
            Thread.sleep(1500)
        }
        val file = found ?: return call.resolve(JSObject())
        val ext = file.name?.substringAfterLast('.', "m4a") ?: "m4a"
        val out = File(context.filesDir, "$target.$ext").apply { parentFile?.mkdirs() }
        val input = context.contentResolver.openInputStream(file.uri) ?: return call.resolve(JSObject())
        input.use { i -> out.outputStream().use { i.copyTo(it) } }
        val startedAt = file.lastModified() - durationMs(out)
        call.resolve(JSObject().put("path", "$target.$ext").put("startedAt", startedAt))
    }

    private fun newestAudio(dir: DocumentFile, from: Long, to: Long): DocumentFile? {
        val files = dir.listFiles().flatMap { if (it.isDirectory) it.listFiles().toList() else listOf(it) }
        return files
            .filter { it.isFile && it.name?.substringAfterLast('.')?.lowercase() in AUDIO && it.lastModified() in from..to }
            .maxByOrNull { it.lastModified() }
    }

    private fun durationMs(file: File): Long = MediaMetadataRetriever().run {
        try {
            setDataSource(file.absolutePath)
            extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        } catch (e: Exception) {
            0L
        } finally {
            release()
        }
    }

    companion object {
        private val UPLOADABLE = setOf("m4a", "mp4", "mp3", "ogg", "opus", "webm", "flac")
        private const val REMINDER_ID = 2
        private const val REMINDER_CHANNEL = "reminder"
        private val AUDIO = setOf("m4a", "mp3", "aac", "amr", "wav", "3gp", "ogg", "opus", "awb")
    }
}
