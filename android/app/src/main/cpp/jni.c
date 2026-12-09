#include <jni.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "whisper.h"

typedef struct {
    JNIEnv *env;
    jobject listener;
    jmethodID method;
} progress_ctx;

static void on_progress(struct whisper_context *ctx, struct whisper_state *state, int progress, void *user) {
    (void) ctx; (void) state;
    progress_ctx *p = (progress_ctx *) user;
    (*p->env)->CallVoidMethod(p->env, p->listener, p->method, progress);
}

// Reads the model from a byte range of a file, so a model stored uncompressed inside the APK loads in place.
typedef struct {
    FILE *file;
    long long remaining;
} region;

static size_t region_read(void *ctx, void *output, size_t size) {
    region *r = (region *) ctx;
    if ((long long) size > r->remaining) size = (size_t) r->remaining;
    size_t got = fread(output, 1, size, r->file);
    r->remaining -= (long long) got;
    return got;
}

static bool region_eof(void *ctx) {
    region *r = (region *) ctx;
    return r->remaining <= 0 || feof(r->file);
}

static void region_close(void *ctx) {
    fclose(((region *) ctx)->file);
}

static struct whisper_context *load_model(const char *path, long long offset, long long length) {
    FILE *file = fopen(path, "rb");
    if (file == NULL) return NULL;
    if (fseeko(file, (off_t) offset, SEEK_SET) != 0) {
        fclose(file);
        return NULL;
    }
    region r = {file, length};
    struct whisper_model_loader loader = {&r, region_read, region_eof, region_close};
    return whisper_init_with_params(&loader, whisper_context_default_params());
}

JNIEXPORT jbyteArray JNICALL
Java_integraminds_screener_plugins_WhisperBridge_transcribe(JNIEnv *env, jobject thiz, jstring model, jlong offset, jlong length,
                                                            jfloatArray audio,
                                                            jstring language, jint threads, jobject listener) {
    (void) thiz;
    const char *model_path = (*env)->GetStringUTFChars(env, model, NULL);
    struct whisper_context *ctx = load_model(model_path, offset, length);
    (*env)->ReleaseStringUTFChars(env, model, model_path);
    if (ctx == NULL) return NULL;

    const char *lang = (*env)->GetStringUTFChars(env, language, NULL);
    struct whisper_full_params params = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    params.language = lang;
    params.n_threads = threads;
    params.translate = false;
    params.print_progress = false;
    params.print_realtime = false;
    params.print_timestamps = false;
    progress_ctx progress = {env, listener, (*env)->GetMethodID(env, (*env)->GetObjectClass(env, listener), "onProgress", "(I)V")};
    params.progress_callback = on_progress;
    params.progress_callback_user_data = &progress;

    jsize n = (*env)->GetArrayLength(env, audio);
    jfloat *samples = (*env)->GetFloatArrayElements(env, audio, NULL);
    int rc = whisper_full(ctx, params, samples, n);
    (*env)->ReleaseFloatArrayElements(env, audio, samples, JNI_ABORT);
    (*env)->ReleaseStringUTFChars(env, language, lang);
    if (rc != 0) {
        whisper_free(ctx);
        return NULL;
    }

    size_t cap = 4096, len = 0;
    char *out = malloc(cap);
    if (out == NULL) {
        whisper_free(ctx);
        return NULL;
    }
    for (int i = 0; i < whisper_full_n_segments(ctx); i++) {
        const char *text = whisper_full_get_segment_text(ctx, i);
        char line[64];
        int head = snprintf(line, sizeof line, "%lld\t%lld\t", (long long) whisper_full_get_segment_t0(ctx, i),
                            (long long) whisper_full_get_segment_t1(ctx, i));
        size_t need = len + head + strlen(text) + 2;
        if (need > cap) {
            while (need > cap) cap *= 2;
            char *grown = realloc(out, cap);
            if (grown == NULL) {
                free(out);
                whisper_free(ctx);
                return NULL;
            }
            out = grown;
        }
        memcpy(out + len, line, head);
        len += head;
        for (const char *c = text; *c; c++) out[len++] = (*c == '\n' || *c == '\r' || *c == '\t') ? ' ' : *c;
        out[len++] = '\n';
    }
    whisper_free(ctx);
    jbyteArray result = (*env)->NewByteArray(env, (jsize) len);
    (*env)->SetByteArrayRegion(env, result, 0, (jsize) len, (const jbyte *) out);
    free(out);
    return result;
}
