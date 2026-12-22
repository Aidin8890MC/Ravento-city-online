/* Bootstrap: loads metadata + small assets, starts the game, then prefetches the big GLB models in the background.
   Geometry is decoded lazily (per part) by game.js through GLBX. If the game needs a model whose GLB has not
   arrived yet, it is read synchronously from the local asset store (rare, and the files are local). */
(function () {
  'use strict';
  var D = (window.__D = { gto: null, models2: null, rigs: {} });
  var cache = {};      // path -> parsed GLB
  var pending = {};    // path -> true while a background fetch is running
  var paths = [];

  // ---- tiny progress overlay (removed when the game starts)
  var box = document.createElement('div');
  box.id = 'bootbox';
  box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1118;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:600 18px Vazirmatn,Tahoma,sans-serif;direction:rtl';
  box.innerHTML = '<div id="bootTxt">در حال بارگذاری…</div><div style="width:min(60vw,320px);height:6px;background:#ffffff26;border-radius:4px;margin-top:14px;overflow:hidden"><div id="bootBar" style="height:100%;width:0;background:#2DD4BF;transition:width .15s"></div></div>';
  document.body.appendChild(box);
  var setP = function (f, t) { var b = document.getElementById('bootBar'); if (b) b.style.width = Math.round(f * 100) + '%'; if (t) { var x = document.getElementById('bootTxt'); if (x) x.textContent = t; } };

  function showErr(m) {
    try {
      var e = document.getElementById('bootErr');
      if (!e) { e = document.createElement('pre'); e.id = 'bootErr'; e.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:40vh;overflow:auto;margin:0;padding:8px;background:#600d;color:#fff;font:11px monospace;z-index:100000;white-space:pre-wrap;direction:ltr'; document.body.appendChild(e); }
      e.textContent += m + '\n';
    } catch (x) { }
  }
  window.addEventListener('error', function (ev) { showErr('ERROR: ' + ev.message + ' @' + (ev.filename || '').split('/').pop() + ':' + ev.lineno); });
  window.addEventListener('unhandledrejection', function (ev) { showErr('REJECTED: ' + (ev.reason && (ev.reason.stack || ev.reason.message) || ev.reason)); });

  function fetchBuf(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status); return r.arrayBuffer(); });
  }
  function syncBuf(url) {
    var x = new XMLHttpRequest();
    x.open('GET', url, false);
    x.overrideMimeType('text/plain; charset=x-user-defined');
    x.send();
    if (x.status !== 200 && x.status !== 0) throw new Error(url + ' -> HTTP ' + x.status);
    var s = x.responseText, n = s.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = s.charCodeAt(i) & 255;
    return u.buffer;
  }

  window.__ASSET = {
    glb: function (path) {
      return cache[path] || (cache[path] = GLBX.parse(syncBuf(path)));
    }
  };

  var total = 7, done = 0, tick = function () { done++; setP(done / total); };
  MeshoptDecoder.ready.then(function () {
    tick();
    return fetchBuf('data/models.json');
  }).then(function (ab) {
    var j = JSON.parse(new TextDecoder().decode(ab));
    D.gto = j.gto; D.models2 = j.models2;
    var seen = {};
    [j.gto].concat(j.models2).forEach(function (m) { m.parts.forEach(function (p) { if (!seen[p.glb]) { seen[p.glb] = 1; paths.push(p.glb); } }); });
    tick();
    return Promise.all(['male', 'female', 'police', 'military'].map(function (k) {
      return fetchBuf('rigs/' + k + '.rig').then(function (b) { D.rigs[k] = new Uint8Array(b); tick(); });
    }));
  }).then(function () {
    // Every model file is read (asynchronously, from local assets) BEFORE the game starts, so the game never
    // has to wait for a file synchronously. Decoding of each part stays lazy.
    total = done + paths.length;
    return new Promise(function (res, rej) {
      var q = paths.slice(), active = 0, failed = false;
      (function pump() {
        if (failed) return;
        if (!q.length && !active) return res();
        while (active < 3 && q.length) {
          (function (p) {
            active++;
            fetchBuf(p).then(function (ab) { cache[p] = GLBX.parse(ab); tick(); })
              .then(function () { active--; pump(); }, function (e) { failed = true; rej(e); });
          })(q.shift());
        }
      })();
    });
  }).then(function () {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'js/game.js'; s.onload = res; s.onerror = function () { rej(new Error('game.js failed to load')); };
      document.body.appendChild(s);
    });
  }).then(function () {
    box.remove();
    var m = document.createElement('script'); m.src = 'js/mp.js'; document.body.appendChild(m);
  }).catch(function (e) {
    console.error(e); showErr('LOAD FAILED: ' + (e && (e.stack || e.message))); setP(1, 'خطا در بارگذاری: ' + (e && e.message));
  });
})();
