package com.toddlerclicks.taproar;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Maps an address inside the app to one of the game's bundled files.
 *
 * The game is served from https://appassets.androidplatform.net/, an address
 * Android sets aside for an app's own files: nothing ever goes over the
 * network for it. "/" is the home page, "/meadow/" is meadow/index.html, and
 * so on, exactly as toddlerclicks.com lays the files out.
 *
 * Plain Java with no Android classes, so it is tested on the computer.
 */
public final class LocalAssets {
  /** The app's own address. Pages from anywhere else are never loaded. */
  public static final String HOST = "appassets.androidplatform.net";
  public static final String ORIGIN = "https://" + HOST;
  public static final String HOME_URL = ORIGIN + "/";
  /** The folder inside the APK's assets that holds the game. */
  public static final String FOLDER = "www";

  private static final Map<String, String> TYPES = new HashMap<>();

  static {
    TYPES.put("html", "text/html");
    TYPES.put("htm", "text/html");
    TYPES.put("js", "text/javascript");
    TYPES.put("mjs", "text/javascript");
    TYPES.put("css", "text/css");
    TYPES.put("json", "application/json");
    TYPES.put("webmanifest", "application/manifest+json");
    TYPES.put("svg", "image/svg+xml");
    TYPES.put("png", "image/png");
    TYPES.put("jpg", "image/jpeg");
    TYPES.put("jpeg", "image/jpeg");
    TYPES.put("webp", "image/webp");
    TYPES.put("gif", "image/gif");
    TYPES.put("ico", "image/x-icon");
    TYPES.put("mp3", "audio/mpeg");
    TYPES.put("wav", "audio/wav");
    TYPES.put("ogg", "audio/ogg");
    TYPES.put("m4a", "audio/mp4");
    TYPES.put("txt", "text/plain");
    TYPES.put("md", "text/plain");
    TYPES.put("xml", "application/xml");
    TYPES.put("woff2", "font/woff2");
  }

  private LocalAssets() {}

  /** True when the address belongs to the app's own files. */
  public static boolean isAppHost(String scheme, String host) {
    return "https".equalsIgnoreCase(scheme) && HOST.equalsIgnoreCase(host);
  }

  /**
   * The asset path for an address's path (already decoded, without its
   * query), or null when it can't be one of the game's files.
   */
  public static String assetPath(String urlPath) {
    String path = urlPath == null || urlPath.isEmpty() ? "/" : urlPath;
    if (!path.startsWith("/")) path = "/" + path;
    if (path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0) return null;
    for (String part : path.split("/")) {
      if (part.equals("..") || part.equals(".")) return null;
    }
    if (path.endsWith("/")) path = path + "index.html";
    return FOLDER + path;
  }

  /** The file's type, from its extension. */
  public static String mimeType(String path) {
    int slash = path.lastIndexOf('/');
    int dot = path.lastIndexOf('.');
    if (dot <= slash) return "application/octet-stream";
    String ext = path.substring(dot + 1).toLowerCase(Locale.ROOT);
    String type = TYPES.get(ext);
    return type == null ? "application/octet-stream" : type;
  }

  /** Text files are sent as UTF-8; pictures and sounds have no encoding. */
  public static String encoding(String mimeType) {
    if (mimeType.startsWith("text/") || mimeType.endsWith("json") || mimeType.endsWith("+xml") || mimeType.equals("application/xml")) {
      return "utf-8";
    }
    return null;
  }
}
