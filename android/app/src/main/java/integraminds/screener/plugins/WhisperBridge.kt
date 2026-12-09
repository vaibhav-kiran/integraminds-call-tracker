package integraminds.screener.plugins

fun interface ProgressListener {
    fun onProgress(percent: Int)
}

object WhisperBridge {
    init {
        System.loadLibrary("whisper_jni")
    }

    external fun transcribe(model: String, offset: Long, length: Long, audio: FloatArray, language: String, threads: Int, listener: ProgressListener): ByteArray?
}
