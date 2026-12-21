package com.toddlerclicks.taproar;

import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * The game's phone voice inside the app.
 *
 * Android's WebView has no text-to-speech, so app-mode.js hands each line to
 * this bridge, which says it with Android's own TextToSpeech. Only voices
 * that are installed on the phone are used, never a voice that needs the
 * internet. Only pages from the app's own address can reach the bridge.
 */
final class SpeechBridge implements WebViewCompat.WebMessageListener, TextToSpeech.OnInitListener {
  static final String NAME = "TapRoarSpeech";
  private static final String TAG = "TapRoarSpeech";

  private final Handler main = new Handler(Looper.getMainLooper());
  private final TextToSpeech tts;
  private final boolean log;
  private boolean ready = false;
  private boolean failed = false;
  private final List<Runnable> waiting = new ArrayList<>();
  private final Map<String, JavaScriptReplyProxy> replyTo = new HashMap<>();
  private final List<JavaScriptReplyProxy> wantVoices = new ArrayList<>();

  private SpeechBridge(Context context, boolean log) {
    this.log = log;
    this.tts = new TextToSpeech(context.getApplicationContext(), this);
  }

  /** Adds the bridge to the WebView, or returns null when this phone's WebView is too old. */
  static SpeechBridge attach(Context context, WebView webView, boolean log) {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
      Log.w(TAG, "WebView too old for the speech bridge; the phone voice stays silent");
      return null;
    }
    SpeechBridge bridge = new SpeechBridge(context, log);
    Set<String> origins = Collections.singleton(LocalAssets.ORIGIN);
    WebViewCompat.addWebMessageListener(webView, NAME, origins, bridge);
    return bridge;
  }

  @Override
  public void onInit(int status) {
    main.post(() -> {
      if (status != TextToSpeech.SUCCESS) {
        failed = true;
        Log.w(TAG, "No text-to-speech engine on this phone");
      } else {
        ready = true;
        tts.setOnUtteranceProgressListener(new Progress());
      }
      for (Runnable r : waiting) r.run();
      waiting.clear();
    });
  }

  @Override
  public void onPostMessage(@NonNull WebView view, @NonNull WebMessageCompat message, @NonNull Uri sourceOrigin,
      boolean isMainFrame, @NonNull JavaScriptReplyProxy replyProxy) {
    if (!LocalAssets.isAppHost(sourceOrigin.getScheme(), sourceOrigin.getHost())) return;
    String data = message.getData();
    if (data == null) return;
    final JSONObject msg;
    try {
      msg = new JSONObject(data);
    } catch (JSONException e) {
      return;
    }
    Runnable work = () -> handle(msg, replyProxy);
    if (ready || failed) work.run();
    else waiting.add(work);
  }

  private void handle(JSONObject msg, JavaScriptReplyProxy reply) {
    String type = msg.optString("type");
    if ("voices".equals(type)) {
      sendVoices(reply, 0);
    } else if ("cancel".equals(type)) {
      if (ready) tts.stop();
      replyTo.clear();
    } else if ("speak".equals(type)) {
      speak(msg, reply);
    }
  }

  private void speak(JSONObject msg, JavaScriptReplyProxy reply) {
    String id = msg.optString("id");
    if (!ready) {
      post(reply, event("error", id).put2("error", "synthesis-unavailable"));
      return;
    }
    String lang = msg.optString("lang", "en-IN");
    Voice voice = pickVoice(msg.optString("voice"), lang);
    if (voice == null) {
      if (log) Log.i(TAG, "No voice on the phone for " + lang);
      post(reply, event("error", id).put2("error", "language-unavailable"));
      return;
    }
    tts.setVoice(voice);
    tts.setSpeechRate(clamp((float) msg.optDouble("rate", 1), 0.1f, 4f));
    tts.setPitch(clamp((float) msg.optDouble("pitch", 1), 0.1f, 4f));
    Bundle params = new Bundle();
    params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, clamp((float) msg.optDouble("volume", 1), 0f, 1f));
    replyTo.put(id, reply);
    int result = tts.speak(msg.optString("text"), TextToSpeech.QUEUE_ADD, params, id);
    if (result != TextToSpeech.SUCCESS) {
      replyTo.remove(id);
      post(reply, event("error", id).put2("error", "synthesis-failed"));
    }
  }

  /** Voices installed on the phone, never ones that need the internet. */
  private List<Voice> localVoices() {
    List<Voice> out = new ArrayList<>();
    if (!ready) return out;
    Set<Voice> all;
    try {
      all = tts.getVoices();
    } catch (RuntimeException e) {
      return out;
    }
    if (all == null) return out;
    for (Voice v : all) {
      if (v.isNetworkConnectionRequired()) continue;
      Set<String> features = v.getFeatures();
      if (features != null && features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
      out.add(v);
    }
    return out;
  }

  private Voice pickVoice(String name, String lang) {
    List<Voice> local = localVoices();
    if (name != null && !name.isEmpty()) {
      for (Voice v : local) if (v.getName().equals(name)) return v;
    }
    Locale want = Locale.forLanguageTag(lang.replace('_', '-'));
    Voice sameCountry = null;
    Voice sameLanguage = null;
    for (Voice v : local) {
      Locale l = v.getLocale();
      if (!l.getLanguage().equals(want.getLanguage())) continue;
      boolean country = l.getCountry().equalsIgnoreCase(want.getCountry());
      if (country && (sameCountry == null || v.getQuality() > sameCountry.getQuality())) sameCountry = v;
      if (sameLanguage == null || v.getQuality() > sameLanguage.getQuality()) sameLanguage = v;
    }
    return sameCountry != null ? sameCountry : sameLanguage;
  }

  private void sendVoices(JavaScriptReplyProxy reply, int attempt) {
    // Right after it starts, an engine may not have listed its voices yet: ask again shortly.
    if (ready && localVoices().isEmpty() && attempt < 4) {
      main.postDelayed(() -> sendVoices(reply, attempt + 1), 1000);
      return;
    }
    JSONObject msg = new JSONObject();
    JSONArray list = new JSONArray();
    try {
      Voice def = ready ? tts.getDefaultVoice() : null;
      for (Voice v : localVoices()) {
        JSONObject o = new JSONObject();
        o.put("name", v.getName());
        o.put("lang", v.getLocale().toLanguageTag());
        o.put("default", def != null && def.getName().equals(v.getName()));
        list.put(o);
      }
      msg.put("type", "voices");
      msg.put("voices", list);
    } catch (JSONException e) {
      return;
    }
    if (log) Log.i(TAG, "Voices on the phone: " + list.length());
    post(reply, msg);
  }

  private void post(JavaScriptReplyProxy reply, JSONObject msg) {
    main.post(() -> {
      try {
        reply.postMessage(msg.toString());
      } catch (RuntimeException e) {
        // The page has gone.
      }
    });
  }

  private void report(String id, String type, String error) {
    main.post(() -> {
      JavaScriptReplyProxy reply = "start".equals(type) ? replyTo.get(id) : replyTo.remove(id);
      if (reply == null) return;
      Event e = event(type, id);
      if (error != null) e.put2("error", error);
      try {
        reply.postMessage(e.toString());
      } catch (RuntimeException ignored) {
        // The page has gone.
      }
    });
  }

  /** Stops talking, for example when the app goes to the background. */
  void stop() {
    if (ready) tts.stop();
    main.post(replyTo::clear);
  }

  void shutdown() {
    main.removeCallbacksAndMessages(null);
    tts.shutdown();
  }

  private static float clamp(float v, float lo, float hi) {
    if (Float.isNaN(v)) return 1f;
    return Math.max(lo, Math.min(hi, v));
  }

  private static Event event(String type, String id) {
    Event e = new Event();
    e.put2("type", type).put2("id", id);
    return e;
  }

  /** A JSONObject whose put doesn't throw for plain strings. */
  private static final class Event extends JSONObject {
    Event put2(String key, String value) {
      try {
        put(key, value);
      } catch (JSONException ignored) {
        // Never thrown for a non-null key.
      }
      return this;
    }
  }

  private final class Progress extends UtteranceProgressListener {
    @Override
    public void onStart(String id) {
      report(id, "start", null);
    }

    @Override
    public void onDone(String id) {
      report(id, "end", null);
    }

    @Override
    @Deprecated
    public void onError(String id) {
      report(id, "error", "synthesis-failed");
    }

    @Override
    public void onError(String id, int code) {
      report(id, "error", "synthesis-failed");
    }

    @Override
    public void onStop(String id, boolean interrupted) {
      report(id, "error", "interrupted");
    }
  }
}
