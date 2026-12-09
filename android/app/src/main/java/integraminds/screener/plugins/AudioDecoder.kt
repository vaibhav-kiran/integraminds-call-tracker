package integraminds.screener.plugins

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.io.File
import java.nio.ByteOrder

object AudioDecoder {
    private const val TARGET_RATE = 16_000

    fun decode(file: File, onProgress: (Int) -> Unit): FloatArray {
        readOwnWav(file)?.let { onProgress(100); return it }
        val extractor = MediaExtractor()
        try {
            extractor.setDataSource(file.absolutePath)
            return decodeWith(extractor, onProgress)
        } finally {
            extractor.release()
        }
    }

    /** The app's own recordings: 44-byte header, 16 kHz mono 16-bit PCM. Anything else goes through MediaCodec. */
    private fun readOwnWav(file: File): FloatArray? {
        if (!file.name.endsWith(".wav") || file.length() < 44) return null
        val bytes = file.readBytes()
        val buf = java.nio.ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        val ok = String(bytes, 0, 4) == "RIFF" && String(bytes, 8, 4) == "WAVE" && String(bytes, 36, 4) == "data" &&
            buf.getShort(20).toInt() == 1 && buf.getShort(22).toInt() == 1 && buf.getInt(24) == TARGET_RATE && buf.getShort(34).toInt() == 16
        if (!ok) return null
        val n = (bytes.size - 44) / 2
        buf.position(44)
        return FloatArray(n) { buf.short / 32768f }
    }

    private fun decodeWith(extractor: MediaExtractor, onProgress: (Int) -> Unit): FloatArray {
        val track = (0 until extractor.trackCount).firstOrNull {
            extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
        } ?: throw IllegalArgumentException("No audio track in recording")
        extractor.selectTrack(track)
        val format = extractor.getTrackFormat(track)
        val durationUs = if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) else 0L
        val codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
        try {
            codec.configure(format, null, null, 0)
            codec.start()
            val (samples, rate) = readAll(extractor, codec, format, durationUs, onProgress)
            return resample(samples, rate)
        } finally {
            codec.runCatching { stop() }
            codec.release()
        }
    }

    private fun readAll(extractor: MediaExtractor, codec: MediaCodec, format: MediaFormat, durationUs: Long, onProgress: (Int) -> Unit): Pair<FloatArray, Int> {
        var sampleRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        var floatPcm = false
        var mono = FloatArray(1 shl 20)
        var count = 0
        val info = MediaCodec.BufferInfo()
        var inputDone = false
        var outputDone = false
        var lastPct = -1
        while (!outputDone) {
            if (!inputDone) {
                val inIndex = codec.dequeueInputBuffer(10_000)
                if (inIndex >= 0) {
                    val size = extractor.readSampleData(codec.getInputBuffer(inIndex)!!, 0)
                    if (size < 0) {
                        codec.queueInputBuffer(inIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                        inputDone = true
                    } else {
                        codec.queueInputBuffer(inIndex, 0, size, extractor.sampleTime, 0)
                        val pct = if (durationUs > 0) (extractor.sampleTime * 100 / durationUs).toInt().coerceIn(0, 100) else 0
                        if (pct != lastPct) onProgress(pct).also { lastPct = pct }
                        extractor.advance()
                    }
                }
            }
            val outIndex = codec.dequeueOutputBuffer(info, 10_000)
            if (outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                val out = codec.outputFormat
                sampleRate = out.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                channels = out.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                floatPcm = out.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
                    out.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
            } else if (outIndex >= 0) {
                val buffer = codec.getOutputBuffer(outIndex)!!.order(ByteOrder.nativeOrder())
                val floats = if (floatPcm) buffer.asFloatBuffer() else null
                val shorts = if (floatPcm) null else buffer.asShortBuffer()
                while ((floats?.remaining() ?: shorts!!.remaining()) >= channels) {
                    var sum = 0f
                    repeat(channels) { sum += floats?.get() ?: (shorts!!.get() / 32768f) }
                    if (count == mono.size) mono = mono.copyOf(count * 2)
                    mono[count++] = sum / channels
                }
                codec.releaseOutputBuffer(outIndex, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
            }
        }
        return mono.copyOf(count) to sampleRate
    }

    private fun resample(input: FloatArray, rate: Int): FloatArray {
        if (rate == TARGET_RATE) return input
        val ratio = rate.toDouble() / TARGET_RATE
        return FloatArray((input.size / ratio).toInt()) { i ->
            val pos = i * ratio
            val j = pos.toInt()
            val frac = (pos - j).toFloat()
            val next = if (j + 1 < input.size) input[j + 1] else input[j]
            input[j] * (1 - frac) + next * frac
        }
    }
}
