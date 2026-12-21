package com.toddlerclicks.taproar;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class LocalAssetsTest {
  @Test
  public void homeAndPagesMapToTheirIndexFiles() {
    assertEquals("www/index.html", LocalAssets.assetPath("/"));
    assertEquals("www/index.html", LocalAssets.assetPath(""));
    assertEquals("www/index.html", LocalAssets.assetPath(null));
    assertEquals("www/meadow/index.html", LocalAssets.assetPath("/meadow/"));
    assertEquals("www/digger/index.html", LocalAssets.assetPath("/digger/"));
  }

  @Test
  public void filesMapStraightThrough() {
    assertEquals("www/meadow/js/app.mjs", LocalAssets.assetPath("/meadow/js/app.mjs"));
    assertEquals("www/sounds/d-dog.mp3", LocalAssets.assetPath("/sounds/d-dog.mp3"));
    assertEquals("www/app-mode.js", LocalAssets.assetPath("app-mode.js"));
  }

  @Test
  public void refusesPathsThatLeaveTheGameFolder() {
    assertNull(LocalAssets.assetPath("/../AndroidManifest.xml"));
    assertNull(LocalAssets.assetPath("/meadow/../../x"));
    assertNull(LocalAssets.assetPath("/./index.html"));
    assertNull(LocalAssets.assetPath("/a\\b"));
  }

  @Test
  public void typesThatBrowsersCheck() {
    // Module scripts are refused by WebView unless served as JavaScript.
    assertEquals("text/javascript", LocalAssets.mimeType("www/meadow/js/app.mjs"));
    assertEquals("text/javascript", LocalAssets.mimeType("www/script.js"));
    assertEquals("text/html", LocalAssets.mimeType("www/index.html"));
    assertEquals("text/css", LocalAssets.mimeType("www/style.css"));
    assertEquals("audio/mpeg", LocalAssets.mimeType("www/sounds/D-DOG.MP3"));
    assertEquals("application/json", LocalAssets.mimeType("www/audio/manifest.json"));
    assertEquals("image/svg+xml", LocalAssets.mimeType("www/meadow/icon.svg"));
    assertEquals("application/octet-stream", LocalAssets.mimeType("www/folder.v2/noext"));
  }

  @Test
  public void textIsUtf8AndSoundsHaveNoEncoding() {
    assertEquals("utf-8", LocalAssets.encoding("text/javascript"));
    assertEquals("utf-8", LocalAssets.encoding("application/json"));
    assertEquals("utf-8", LocalAssets.encoding("image/svg+xml"));
    assertNull(LocalAssets.encoding("audio/mpeg"));
    assertNull(LocalAssets.encoding("image/png"));
  }

  @Test
  public void onlyTheAppsOwnSecureAddressCounts() {
    assertTrue(LocalAssets.isAppHost("https", "appassets.androidplatform.net"));
    assertFalse(LocalAssets.isAppHost("http", "appassets.androidplatform.net"));
    assertFalse(LocalAssets.isAppHost("https", "toddlerclicks.com"));
    assertFalse(LocalAssets.isAppHost("https", "appassets.androidplatform.net.example.com"));
    assertFalse(LocalAssets.isAppHost("https", null));
  }
}
