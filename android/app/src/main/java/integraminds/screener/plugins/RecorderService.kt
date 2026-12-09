package integraminds.screener.plugins

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import androidx.core.app.ServiceCompat
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch

class RecorderService : Service() {
    private var recorder: MediaRecorder? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        recorder?.runCatching { stop() }
        recorder?.release()
        recorder = null
        try {
            val path = intent?.getStringExtra(EXTRA_PATH) ?: throw IllegalArgumentException("Missing path")
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(NotificationChannel(CHANNEL, "Call recording", NotificationManager.IMPORTANCE_LOW))
            val notification = Notification.Builder(this, CHANNEL)
                .setContentTitle("Recording call on speaker")
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setOngoing(true)
                .build()
            ServiceCompat.startForeground(this, 1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)

            val file = File(filesDir, path).apply { parentFile?.mkdirs() }
            val r = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(this) else @Suppress("DEPRECATION") MediaRecorder()
            recorder = r
            r.setAudioSource(MediaRecorder.AudioSource.MIC)
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            r.setAudioSamplingRate(16_000)
            r.setAudioEncodingBitRate(64_000)
            r.setOutputFile(file.absolutePath)
            r.prepare()
            r.start()
            started?.complete(Unit)
        } catch (e: Exception) {
            started?.completeExceptionally(e)
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        recorder?.runCatching { stop() }
        recorder?.release()
        recorder = null
        stopped?.countDown()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_PATH = "path"
        private const val CHANNEL = "recording"

        @Volatile var started: CompletableFuture<Unit>? = null
        @Volatile var stopped: CountDownLatch? = null
    }
}
