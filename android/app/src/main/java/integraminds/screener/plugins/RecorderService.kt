package integraminds.screener.plugins

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import androidx.core.app.ServiceCompat
import java.io.File
import java.io.RandomAccessFile
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch

/**
 * Records the call on speaker to a 16 kHz mono WAV. If Android silences the current microphone source
 * during the call (3 s of digital silence, or the system flags the capture as silenced), it switches to
 * the next source and keeps writing to the same file.
 */
class RecorderService : Service() {
    @Volatile private var running = false
    private var worker: Thread? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        halt()
        try {
            val path = intent?.getStringExtra(EXTRA_PATH) ?: throw IllegalArgumentException("Missing path")
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(NotificationChannel(CHANNEL, "Call recording", NotificationManager.IMPORTANCE_LOW))
            val notification = Notification.Builder(this, CHANNEL)
                .setContentTitle("Recording this screening call")
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setOngoing(true)
                .build()
            ServiceCompat.startForeground(this, 1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            val file = File(filesDir, path).apply { parentFile?.mkdirs() }
            val a11y = CallAudioService.instance
            a11y?.showOverlay()
            val sources = if (a11y != null) listOf(VOICE_RECOGNITION, MIC, CAMCORDER) else listOf(MIC, VOICE_RECOGNITION, CAMCORDER)
            running = true
            worker = Thread { record(file, sources) }.apply { start() }
        } catch (e: Exception) {
            started?.completeExceptionally(e)
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        halt()
        CallAudioService.instance?.hideOverlay()
        stopped?.countDown()
        super.onDestroy()
    }

    private fun halt() {
        running = false
        worker?.join(3000)
        worker = null
    }

    @SuppressLint("MissingPermission")
    private fun open(sources: List<Int>, from: Int): Pair<Int, AudioRecord>? {
        val min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        for (i in from until sources.size) {
            val rec = runCatching {
                AudioRecord(sources[i], RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min, RATE * 2))
            }.getOrNull() ?: continue
            if (rec.state == AudioRecord.STATE_INITIALIZED && runCatching { rec.startRecording() }.isSuccess &&
                rec.recordingState == AudioRecord.RECORDSTATE_RECORDING) return i to rec
            rec.release()
        }
        return null
    }

    private fun record(file: File, sources: List<Int>) {
        var opened = open(sources, 0)
        if (opened == null) {
            started?.completeExceptionally(IllegalStateException("The microphone is busy or blocked."))
            stopSelf()
            return
        }
        started?.complete(Unit)
        var (index, rec) = opened
        val buf = ShortArray(RATE / 10)
        val bytes = ByteArray(buf.size * 2)
        var dataBytes = 0L
        var silentRun = 0
        var silentChunks = 0
        RandomAccessFile(file, "rw").use { out ->
            out.setLength(0)
            out.write(ByteArray(44))
            while (running) {
                val n = rec.read(buf, 0, buf.size)
                if (n <= 0) continue
                var zero = true
                for (i in 0 until n) {
                    val s = buf[i].toInt()
                    if (s != 0) zero = false
                    bytes[2 * i] = s.toByte()
                    bytes[2 * i + 1] = (s shr 8).toByte()
                }
                out.write(bytes, 0, n * 2)
                dataBytes += n * 2
                val silenced = zero || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && rec.activeRecordingConfiguration?.isClientSilenced == true)
                if (silenced) silentChunks++
                silentRun = if (silenced) silentRun + 1 else 0
                if (silentRun >= 30 && index < sources.lastIndex) {
                    rec.runCatching { stop() }
                    rec.release()
                    opened = open(sources, index + 1) ?: open(sources, index)
                    if (opened == null) break
                    index = opened!!.first
                    rec = opened!!.second
                    silentRun = 0
                }
            }
            rec.runCatching { stop() }
            rec.release()
            out.seek(0)
            out.write(wavHeader(dataBytes))
        }
        lastSilentSeconds = silentChunks / 10.0
        lastSource = SOURCE_NAMES[sources[index]] ?: "unknown"
    }

    private fun wavHeader(data: Long): ByteArray {
        val h = java.nio.ByteBuffer.allocate(44).order(java.nio.ByteOrder.LITTLE_ENDIAN)
        h.put("RIFF".toByteArray()).putInt((36 + data).toInt()).put("WAVE".toByteArray())
        h.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(RATE).putInt(RATE * 2).putShort(2).putShort(16)
        h.put("data".toByteArray()).putInt(data.toInt())
        return h.array()
    }

    companion object {
        const val EXTRA_PATH = "path"
        private const val CHANNEL = "recording"
        private const val RATE = 16_000
        private const val MIC = MediaRecorder.AudioSource.MIC
        private const val VOICE_RECOGNITION = MediaRecorder.AudioSource.VOICE_RECOGNITION
        private const val CAMCORDER = MediaRecorder.AudioSource.CAMCORDER
        private val SOURCE_NAMES = mapOf(MIC to "mic", VOICE_RECOGNITION to "voice_recognition", CAMCORDER to "camcorder")

        @Volatile var started: CompletableFuture<Unit>? = null
        @Volatile var stopped: CountDownLatch? = null
        @Volatile var lastSilentSeconds = 0.0
        @Volatile var lastSource = ""
    }
}
