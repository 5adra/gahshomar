/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-a454db71'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "bfe1582dbcc7e2749abcbe4565ec9934"
  }, {
    "url": "pwa-512x512.png",
    "revision": "810134843771f52909a214ea828caf69"
  }, {
    "url": "pwa-192x192.png",
    "revision": "957a1ae3d042d7791c84b52100005081"
  }, {
    "url": "index.html",
    "revision": "a056ad27950d93291e8f1c834aa920cc"
  }, {
    "url": "icon.svg",
    "revision": "eea6d5aea9de7d53ef76b6e97dda40f6"
  }, {
    "url": "favicon.ico",
    "revision": "a17f3827869a6e3b109da47f8cc5e6b2"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e7a1fdb3412b5500e44312c1abfacc1a"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-CmhPvsvV.js",
    "revision": null
  }, {
    "url": "assets/index-DcSFmIUk.css",
    "revision": null
  }, {
    "url": "assets/index-BV4GDwW6.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_87206481.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e7a1fdb3412b5500e44312c1abfacc1a"
  }, {
    "url": "favicon.ico",
    "revision": "a17f3827869a6e3b109da47f8cc5e6b2"
  }, {
    "url": "icon.svg",
    "revision": "eea6d5aea9de7d53ef76b6e97dda40f6"
  }, {
    "url": "pwa-192x192.png",
    "revision": "957a1ae3d042d7791c84b52100005081"
  }, {
    "url": "pwa-512x512.png",
    "revision": "810134843771f52909a214ea828caf69"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "bfe1582dbcc7e2749abcbe4565ec9934"
  }, {
    "url": "manifest.webmanifest",
    "revision": "aa4dede48313d4b59824f9e8d1604dce"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "google-fonts-stylesheets",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-webfonts",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 20,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
