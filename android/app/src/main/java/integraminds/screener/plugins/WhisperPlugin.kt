package integraminds.screener.plugins

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

@CapacitorPlugin(name = "Whisper")
class WhisperPlugin : Plugin() {
    private val models get() = File(context.filesDir, "models").apply { mkdirs() }
    private fun modelFile(name: String) = File(models, "ggml-$name.bin")

    private data class ModelSource(val path: String, val offset: Long, val length: Long)

    // A downloaded model wins; otherwise use the copy shipped uncompressed in the APK, read in place.
    private fun modelSource(name: String): ModelSource? {
        val file = modelFile(name)
        if (file.exists()) return ModelSource(file.absolutePath, 0, file.length())
        return try {
            context.assets.openFd("models/ggml-$name.bin").use {
                ModelSource(context.applicationInfo.sourceDir, it.startOffset, it.length)
            }
        } catch (e: Exception) {
            null
        }
    }

    @PluginMethod
    fun hasModel(call: PluginCall) {
        call.resolve(JSObject().put("present", modelSource(call.getString("model", "base")!!) != null))
    }

    @PluginMethod
    fun downloadModel(call: PluginCall) {
        val name = call.getString("model", "base")!!
        if (name !in setOf("tiny", "base", "small")) return call.reject("Unknown model $name")
        if (modelSource(name) != null) return call.resolve()
        Thread {
            try {
                download(name)
                call.resolve()
            } catch (e: Exception) {
                call.reject("Model download failed. Check the internet connection and retry. (${e.message})")
            }
        }.start()
    }

    @PluginMethod
    fun transcribe(call: PluginCall) {
        val path = call.getString("path") ?: return call.reject("Missing path")
        val name = call.getString("model", "base")!!
        val language = call.getString("language", "auto")!!
        Thread {
            try {
                val model = modelSource(name) ?: throw IllegalStateException("Speech model is not downloaded yet.")
                val audio = AudioDecoder.decode(File(context.filesDir, path)) { progress("decode", it) }
                val threads = Runtime.getRuntime().availableProcessors().coerceIn(2, 6)
                val bytes = WhisperBridge.transcribe(model.path, model.offset, model.length, audio, language, threads) { progress("transcribe", it) }
                    ?: throw IllegalStateException("Transcription failed.")
                val raw = String(bytes, Charsets.UTF_8)
                val segments = JSArray()
                raw.lineSequence().filter { it.isNotBlank() }.forEach { line ->
                    val (t0, t1, text) = line.split('\t', limit = 3)
                    segments.put(JSObject().put("start", t0.toLong() / 100.0).put("end", t1.toLong() / 100.0).put("text", text.trim()))
                }
                call.resolve(JSObject().put("segments", segments))
            } catch (e: Throwable) {
                call.reject(e.message ?: "Transcription failed.")
            }
        }.start()
    }

    private fun download(name: String) {
        val target = modelFile(name)
        val part = File(models, "ggml-$name.bin.part")
        val conn = URL("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-$name.bin").openConnection() as HttpURLConnection
        conn.instanceFollowRedirects = true
        conn.connect()
        if (conn.responseCode != 200) throw IllegalStateException("HTTP ${conn.responseCode}")
        val total = conn.contentLengthLong
        var done = 0L
        var lastPct = -1
        conn.inputStream.use { input ->
            part.outputStream().use { out ->
                val buf = ByteArray(1 shl 16)
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    done += n
                    val pct = if (total > 0) (done * 100 / total).toInt() else 0
                    if (pct != lastPct) progress("download", pct).also { lastPct = pct }
                }
            }
        }
        if (total > 0 && done != total) throw IllegalStateException("Download incomplete")
        part.renameTo(target)
    }

    private fun progress(stage: String, pct: Int) {
        notifyListeners("progress", JSObject().put("stage", stage).put("pct", pct))
    }
}
