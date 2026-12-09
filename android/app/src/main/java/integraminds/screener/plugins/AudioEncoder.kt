package integraminds.screener.plugins

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import java.io.File

/** Encodes 16 kHz mono samples (from AudioDecoder) to AAC in an .m4a, about 0.5 MB a minute, for upload. */
object AudioEncoder {
    private const val RATE = 16_000
    private const val BITRATE = 64_000

    fun encode(samples: FloatArray, out: File) {
        val tmp = File(out.path + ".part")
        val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, RATE, 1).apply {
            setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
            setInteger(MediaFormat.KEY_BIT_RATE, BITRATE)
            setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16_384)
        }
        val muxer = MediaMuxer(tmp.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        var muxing = false
        try {
            codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            codec.start()
            run {
                val total = samples.size * 2L
                var read = 0L
                var inputDone = false
                var track = -1
                val info = MediaCodec.BufferInfo()
                while (true) {
                    if (!inputDone) {
                        val i = codec.dequeueInputBuffer(10_000)
                        if (i >= 0) {
                            val buf = codec.getInputBuffer(i)!!
                            val n = minOf(buf.capacity().toLong(), total - read).toInt() and 1.inv()
                            if (n <= 0) {
                                codec.queueInputBuffer(i, 0, 0, presentationUs(read), MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                inputDone = true
                            } else {
                                buf.clear()
                                val first = (read / 2).toInt()
                                for (k in first until first + n / 2) {
                                    val v = (samples[k].coerceIn(-1f, 1f) * 32767f).toInt()
                                    buf.put(v.toByte())
                                    buf.put((v shr 8).toByte())
                                }
                                codec.queueInputBuffer(i, 0, n, presentationUs(read), 0)
                                read += n
                            }
                        }
                    }
                    val o = codec.dequeueOutputBuffer(info, 10_000)
                    when {
                        o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                            track = muxer.addTrack(codec.outputFormat)
                            muxer.start()
                            muxing = true
                        }
                        o >= 0 -> {
                            val buf = codec.getOutputBuffer(o)!!
                            val config = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                            if (!config && info.size > 0 && muxing) muxer.writeSampleData(track, buf, info)
                            codec.releaseOutputBuffer(o, false)
                            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                        }
                    }
                }
            }
        } finally {
            codec.runCatching { stop() }
            codec.release()
            if (muxing) muxer.runCatching { stop() }
            muxer.release()
        }
        if (!tmp.renameTo(out)) throw IllegalStateException("Could not save the compressed recording.")
    }

    private fun presentationUs(bytes: Long) = bytes / 2 * 1_000_000L / RATE
}
