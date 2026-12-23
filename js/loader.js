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

  // Assets are kept in the browser cache (bump the version when a model changes), downloads that stall are
  // aborted and retried, and the received size is shown so the screen never looks frozen.
  var CACHE = 'rc-assets-v1', got = 0;
  function show(n) { got += n; var x = document.getElementById('bootTxt'); if (x) x.textContent = 'در حال بارگذاری… ' + (got / 1048576).toFixed(1) + ' مگابایت'; }
  // Status line: which files are still waiting, and for how long (so a stall can be told apart from a freeze).
  var waiting = {}, t0 = Date.now();
  var info = document.createElement('div');
  info.style.cssText = 'margin-top:10px;font:12px monospace;opacity:.7;direction:ltr;text-align:center;max-width:90vw';
  box.appendChild(info);
  function warmUp(scene, camera, renderer) {
    var list = [], gl = renderer.getContext(), i = 0, step = 12;
    scene.traverse(function (o) { if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.visible) { list.push([o, o.frustumCulled]); o.visible = false; } });
    renderer.domElement.addEventListener('webglcontextlost', function () { window.__step('GPU lost at ' + i + '/' + list.length); });
    return new Promise(function (res, rej) {
      (function next() {
        try {
          if (gl.isContextLost()) throw new Error('GPU memory lost at ' + i + '/' + list.length);
          window.__step('draw ' + i + '/' + list.length);
          var t = document.getElementById('bootTxt'); if (t) t.textContent = 'در حال ساخت شهر… ' + Math.round(100 * i / Math.max(1, list.length)) + '٪';
          if (i >= list.length) { list.forEach(function (e) { e[0].visible = true; e[0].frustumCulled = e[1]; }); return res(); }
          var part = list.slice(i, i + step);
          part.forEach(function (e) { e[0].visible = true; e[0].frustumCulled = false; });
          renderer.render(scene, camera); gl.finish();
          part.forEach(function (e) { e[0].visible = false; });
          i += step;
          setTimeout(next, 30);
        } catch (e) { rej(e); }
      })();
    });
  }
  var TRACE = 'rc_trace', last = '';
  try { last = localStorage.getItem(TRACE) || ''; } catch (e) {}
  window.__step = function (name) { try { localStorage.setItem(TRACE, name); } catch (e) {} };
  if (last && last !== 'ok') {
    var prev = document.createElement('div');
    prev.style.cssText = 'margin-top:8px;font:12px monospace;color:#fbbf24;direction:ltr';
    prev.textContent = 'last stop: ' + last;
    box.appendChild(prev);
  }
  var watch = setInterval(function () {
    var w = Object.keys(waiting).map(function (k) { return k.split('/').pop() + (waiting[k] > 1 ? ' x' + waiting[k] : ''); });
    info.textContent = 'v8 | ' + Math.round((Date.now() - t0) / 1000) + 's | ' + done + '/' + total + (w.length ? ' | ' + w.join(', ') : '');
  }, 500);

  function openCache() { return window.caches ? caches.open(CACHE).catch(function () { return null; }) : Promise.resolve(null); }
  function download(url) {
    var ctl = window.AbortController ? new AbortController() : null, timer;
    var arm = function () { clearTimeout(timer); timer = setTimeout(function () { if (ctl) ctl.abort(); }, 25000); };
    arm();
    return fetch(url, { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status);
      if (!r.body || !r.body.getReader) return r.arrayBuffer().then(function (b) { show(b.byteLength); return b; });
      var rd = r.body.getReader(), chunks = [], size = 0;
      return (function read() {
        return rd.read().then(function (x) {
          arm();
          if (!x.done) { chunks.push(x.value); size += x.value.length; show(x.value.length); return read(); }
          var u = new Uint8Array(size), at = 0;
          chunks.forEach(function (c) { u.set(c, at); at += c.length; });
          return u.buffer;
        });
      })();
    }).then(function (b) { clearTimeout(timer); return b; }, function (e) { clearTimeout(timer); throw e; });
  }
  function retry(url, n) {
    waiting[url] = n;
    return download(n > 1 ? url + '?r=' + n : url).catch(function (e) {
      if (n >= 6) throw e;
      return new Promise(function (res) { setTimeout(res, 1000 * n); }).then(function () { return retry(url, n + 1); });
    });
  }
  function fetchBuf(url) {
    waiting[url] = 1;
    return openCache().then(function (c) {
      return (c ? c.match(url) : Promise.resolve(null)).then(function (hit) {
        if (hit) return hit.arrayBuffer().then(function (b) { delete waiting[url]; return b; });
        return retry(url, 1).then(function (b) {
          delete waiting[url];
          if (c) c.put(url, new Response(b.slice(0))).catch(function () {});
          return b;
        });
      });
    });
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
    // game.js is downloaded with the same timeout + retry as the models (a plain <script> tag can wait forever).
    // It is not put in the asset cache, so updates arrive normally.
    clearInterval(watch); info.textContent = 'v8 | downloading game.js';
    return retry('js/game.js', 1);
  }).then(function (ab) {
    delete waiting['js/game.js'];
    info.textContent = 'v8 | running game.js (' + Math.round(ab.byteLength / 1024) + ' KB)';
    setP(1, 'در حال ساخت شهر…');
    return new Promise(function (res) { setTimeout(res, 300); }).then(function () { return ab; });
  }).then(function (ab) {
    // Light graphics at startup (no shadows, 1x resolution): the first frame is what stalls on the phone.
    if (window.NET && NET.me) NET.me.settings = Object.assign({}, NET.me.settings, { gfx: 'low' });
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); // Tracer: before each section of game.js, save its name. If the page freezes or crashes, the next load shows it.
      var n = 0, code = new TextDecoder().decode(ab).replace(/^\/\* -{5,} (.*?) -{5,} \*\/.*$/gm, function (line, name) {
        return ';__step(' + JSON.stringify(++n + ' ' + name) + ');' + line;
      });
      // Weak phones hang if the whole city is sent to the GPU in one frame: draw it in small groups first.
      // Match only the top-level start line, so new lines added after it in game.js don't disable this.
      var START = /^requestAnimationFrame\(loop\);/m;
      if (!START.test(code)) throw new Error('loader: start line not found in game.js');
      code = code.replace(START, function () { return 'window.__warm=(' + warmUp.toString() + ')(scene,camera,renderer).then(function(){requestAnimationFrame(loop)});'; });
      code = code.replace("antialias:true,powerPreference:'high-performance'", 'antialias:false');
      // Same city on every device: seeded random (server world_seed) only while game.js builds the world.
      var SEED = 'window.__rnd=Math.random;Math.random=(function(a){return function(){a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}})(1447819767);';
      s.src = URL.createObjectURL(new Blob([SEED + code + '\n;Math.random=window.__rnd;__step("end of game.js");'], { type: 'text/javascript' }));
      s.onload = function () { if (window.__mp) Promise.resolve(window.__warm).then(res, rej); else rej(new Error('game.js stopped with an error')); };
      s.onerror = function () { rej(new Error('game.js failed to load')); };
      document.body.appendChild(s);
    });
  }).then(function () {
    box.remove();
    __step('first frame');
    requestAnimationFrame(function () { requestAnimationFrame(function () { __step('ok'); }); });
    var m = document.createElement('script'); m.src = 'js/mp.js?t=' + Date.now(); document.body.appendChild(m);
    var ec = document.createElement('script'); ec.src = 'js/eco.js?t=' + Date.now(); document.body.appendChild(ec);
    var gr = document.createElement('script'); gr.src = 'js/garage.js?t=' + Date.now(); document.body.appendChild(gr);
  }).catch(function (e) {
    console.error(e);
    var again = document.createElement('button'); again.textContent = 'تلاش دوباره'; again.style.cssText = 'margin-top:16px;padding:10px 24px;border:0;border-radius:8px;font:inherit';
    again.onclick = function () { location.reload(); }; box.appendChild(again);
    showErr('LOAD FAILED: ' + (e && (e.stack || e.message))); setP(1, 'خطا در بارگذاری: ' + (e && e.message));
  });
})();
