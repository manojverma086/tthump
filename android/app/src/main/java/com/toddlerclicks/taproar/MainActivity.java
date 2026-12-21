package com.toddlerclicks.taproar;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import androidx.annotation.RequiresApi;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Tap & Roar: the whole game in one screen.
 *
 * Shows the game's own pages, bundled inside the app, in a full-screen
 * WebView. The app has no internet permission: every page, picture and sound
 * comes from the APK, and any request for another address is refused here as
 * well. Links never open a browser, so a toddler can't wander out of the game.
 */
public class MainActivity extends Activity {
  private static final String TAG = "TapRoar";
  private static final String WEB_TAG = "TapRoarWeb";
  private static final String NET_TAG = "TapRoarNet";
  private static final int MIC_REQUEST = 7;

  private WebView webView;
  private SpeechBridge speech;
  private PermissionRequest pendingMic;
  private boolean debuggable;
  private OnBackInvokedCallback backCallback;

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    WebView.setWebContentsDebuggingEnabled(debuggable);

    Window window = getWindow();
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

    // The WebView sits in a plain frame: the frame keeps clear of the camera
    // cutout, so taps land exactly where the game draws.
    FrameLayout frame = new FrameLayout(this);
    frame.setBackgroundColor(0xFFBFE9FF);
    webView = new WebView(this);
    webView.setBackgroundColor(0xFFBFE9FF);
    frame.addView(webView, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    setContentView(frame);
    keepClearOfCameraCutout(frame);

    WebSettings s = webView.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setGeolocationEnabled(false);
    s.setSupportMultipleWindows(false);
    s.setJavaScriptCanOpenWindowsAutomatically(false);
    s.setSupportZoom(false);
    s.setBuiltInZoomControls(false);
    s.setTextZoom(100);

    speech = SpeechBridge.attach(this, webView, debuggable);
    webView.setWebViewClient(new GameClient());
    webView.setWebChromeClient(new GameChrome());

    if (savedInstanceState != null) webView.restoreState(savedInstanceState);
    if (webView.getUrl() == null) webView.loadUrl(LocalAssets.HOME_URL);

    if (Build.VERSION.SDK_INT >= 33) {
      backCallback = this::goBack;
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
    }
  }

  /** Back goes to the previous page of the game, and leaves the app from home. */
  private void goBack() {
    if (webView != null && webView.canGoBack()) webView.goBack();
    else finish();
  }

  /** Older phones (before Android 13) send the back button as a key. */
  @Override
  public boolean onKeyDown(int keyCode, KeyEvent event) {
    if (keyCode == KeyEvent.KEYCODE_BACK && Build.VERSION.SDK_INT < 33) {
      goBack();
      return true;
    }
    return super.onKeyDown(keyCode, event);
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideSystemBars();
  }

  @SuppressWarnings("deprecation")
  private void hideSystemBars() {
    Window window = getWindow();
    if (Build.VERSION.SDK_INT >= 30) {
      WindowInsetsController c = window.getInsetsController();
      if (c != null) {
        c.hide(WindowInsets.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      }
    } else {
      window.getDecorView().setSystemUiVisibility(
          View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
              | View.SYSTEM_UI_FLAG_FULLSCREEN
              | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
              | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
              | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
              | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
  }

  /** On newer phones the game runs edge to edge; keep it out from under the camera hole. */
  private void keepClearOfCameraCutout(View view) {
    if (Build.VERSION.SDK_INT < 30) return;
    view.setOnApplyWindowInsetsListener((v, insets) -> {
      Insets cut = insets.getInsets(WindowInsets.Type.displayCutout());
      v.setPadding(cut.left, cut.top, cut.right, cut.bottom);
      return insets;
    });
  }

  @Override
  protected void onSaveInstanceState(Bundle outState) {
    super.onSaveInstanceState(outState);
    if (webView != null) webView.saveState(outState);
  }

  @Override
  protected void onPause() {
    super.onPause();
    if (speech != null) speech.stop();
    if (webView != null) webView.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    if (webView != null) webView.onResume();
    hideSystemBars();
  }

  @Override
  protected void onDestroy() {
    if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
      getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
    }
    if (speech != null) speech.shutdown();
    if (webView != null) {
      webView.stopLoading();
      webView.destroy();
      webView = null;
    }
    super.onDestroy();
  }

  @Override
  public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    if (requestCode != MIC_REQUEST || pendingMic == null) return;
    PermissionRequest request = pendingMic;
    pendingMic = null;
    if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
      request.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
    } else {
      request.deny();
    }
  }

  /** Serves the game's own files and refuses everything else. */
  private final class GameClient extends WebViewClient {
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      if (LocalAssets.isAppHost(url.getScheme(), url.getHost())) return false;
      // No browser, no Play Store, no mail: a toddler stays in the game.
      if (debuggable) Log.w(NET_TAG, "blocked link " + url);
      return true;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      if (!LocalAssets.isAppHost(url.getScheme(), url.getHost())) {
        String scheme = url.getScheme();
        if ("data".equals(scheme) || "blob".equals(scheme)) return null;
        if (debuggable) Log.w(NET_TAG, "blocked request " + url);
        return refused(403, "Forbidden");
      }
      String path = LocalAssets.assetPath(url.getPath());
      if (path == null) return refused(404, "Not Found");
      AssetManager assets = getAssets();
      try {
        InputStream in = assets.open(path);
        String type = LocalAssets.mimeType(path);
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        headers.put("Access-Control-Allow-Origin", LocalAssets.ORIGIN);
        return new WebResourceResponse(type, LocalAssets.encoding(type), 200, "OK", headers, in);
      } catch (IOException e) {
        if (debuggable) Log.w(NET_TAG, "missing file " + url.getPath());
        return refused(404, "Not Found");
      }
    }

    @Override
    @RequiresApi(26)
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
      // The page's process stopped (the phone ran short of memory, or it crashed).
      // Start the game again from home instead of letting the whole app close.
      Log.w(TAG, "game page stopped (crash: " + detail.didCrash() + "); reopening home");
      if (webView == view) {
        ViewGroup parent = (ViewGroup) view.getParent();
        if (parent != null) parent.removeView(view);
        view.destroy();
        webView = null;
        recreate();
      }
      return true;
    }

    private WebResourceResponse refused(int code, String reason) {
      return new WebResourceResponse("text/plain", "utf-8", code, reason, new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }
  }

  private final class GameChrome extends WebChromeClient {
    @Override
    public boolean onConsoleMessage(ConsoleMessage m) {
      if (debuggable) {
        String line = m.messageLevel() + " " + m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")";
        if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.e(WEB_TAG, line);
        else if (m.messageLevel() == ConsoleMessage.MessageLevel.WARNING) Log.w(WEB_TAG, line);
        else Log.i(WEB_TAG, line);
      }
      return true;
    }

    /** The microphone, for a grown-up recording the family's voice. Nothing else. */
    @Override
    public void onPermissionRequest(PermissionRequest request) {
      Uri origin = request.getOrigin();
      boolean ours = origin != null && LocalAssets.isAppHost(origin.getScheme(), origin.getHost());
      boolean micOnly = request.getResources().length == 1
          && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(request.getResources()[0]);
      if (!ours || !micOnly) {
        request.deny();
        return;
      }
      if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
        request.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        return;
      }
      if (pendingMic != null) pendingMic.deny();
      pendingMic = request;
      requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MIC_REQUEST);
    }

    @Override
    public void onPermissionRequestCanceled(PermissionRequest request) {
      if (pendingMic == request) pendingMic = null;
    }
  }

  static {
    Log.i(TAG, "Tap & Roar app " + BuildConfig.VERSION_NAME);
  }
}
