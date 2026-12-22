/* Shared map: see other players on foot / in cars. */
(function () {
  'use strict';
  var G = window.__mp, sb = NET.sb, T = THREE;
  if (!G || !NET.me) return;
  var CELL = 300, chans = {}, others = {}, myCell = '', lastSend = 0, lastKey = '';
  var r2 = function (n) { return Math.round(n * 100) / 100; };

  function label(name) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    var x = cv.getContext('2d'); x.font = 'bold 34px sans-serif'; x.textAlign = 'center';
    x.lineWidth = 6; x.strokeStyle = '#000'; x.strokeText(name, 128, 44); x.fillStyle = '#fff'; x.fillText(name, 128, 44);
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
    s.scale.set(3.2, .8, 1); return s;
  }
  function drop(o) {
    if (o.car) { G.scene.remove(o.car.g); o.car.mats.forEach(function (m) { m.dispose(); }); o.car = null; }
    if (o.hum) { G.scene.remove(o.hum.g); o.hum = null; }
  }
  function remove(id) { var o = others[id]; if (!o) return; drop(o); G.scene.remove(o.tag); o.tag.material.map.dispose(); o.tag.material.dispose(); delete others[id]; }

  function onState(m) {
    var d = m.payload; if (!d || d.id === NET.me.id || !Array.isArray(d.p)) return;
    var o = others[d.id];
    if (!o) { o = others[d.id] = { tag: label(String(d.u).slice(0, 16)), car: null, hum: null, key: '', ph: 0 }; G.scene.add(o.tag); }
    var key = d.m ? d.m + ':' + d.c : 'foot';
    if (key !== o.key) {
      drop(o); o.key = key;
      var mi = -1; for (var i = 0; i < G.MODS.length; i++) if (G.MODS[i].id === d.m) mi = i;
      if (mi >= 0) {
        o.car = G.makeCar(mi, d.c);
        var k = G.V.indexOf(o.car); if (k >= 0) G.V.splice(k, 1); /* keep it out of local AI and physics */
      } else { o.hum = G.makeHuman('male', { id: 99, shift: 0, hue: 0, tint: .5, val: 1.15 }); G.scene.add(o.hum.g); }
      (o.car || o.hum).g.position.fromArray(d.p);
    }
    o.to = d; o.seen = performance.now();
  }

  function send() {
    var ch = chans[myCell], P = G.player, now = performance.now();
    if (!ch || ch.state !== 'joined' || (P.mode !== 'car' && P.mode !== 'foot')) return;
    var c = P.mode === 'car' ? P.car : null, pos = c ? c.pos : P.pos;
    var d = { id: NET.me.id, u: NET.me.username, p: [r2(pos.x), r2(pos.y), r2(pos.z)], h: r2(c ? c.g.rotation.y : P.hum.g.rotation.y) };
    if (c) { d.m = c.model.id; d.c = c.paintHex; d.rx = r2(c.g.rotation.x); d.rz = r2(c.g.rotation.z); }
    var key = JSON.stringify(d); if (key === lastKey && now - lastSend < 1000) return;
    lastKey = key; lastSend = now;
    ch.send({ type: 'broadcast', event: 's', payload: d });
  }

  function cells() {
    var P = G.player, pos = P.mode === 'car' && P.car ? P.car.pos : P.pos;
    var cx = Math.floor(pos.x / CELL), cz = Math.floor(pos.z / CELL), want = {};
    for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) want['cell:' + (cx + a) + ':' + (cz + b)] = 1;
    myCell = 'cell:' + cx + ':' + cz;
    Object.keys(want).forEach(function (t) {
      if (!chans[t]) chans[t] = sb.channel(t, { config: { private: true, broadcast: { self: false } } }).on('broadcast', { event: 's' }, onState).subscribe();
    });
    Object.keys(chans).forEach(function (t) { if (!want[t]) { sb.removeChannel(chans[t]); delete chans[t]; } });
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(.1, (now - last) / 1000); last = now;
    var k = 1 - Math.exp(-dt * 12);
    Object.keys(others).forEach(function (id) {
      var o = others[id]; if (now - o.seen > 4000) return remove(id);
      var d = o.to, obj = o.car || o.hum, g = obj.g, p = g.position;
      var dx = d.p[0] - p.x, dz = d.p[2] - p.z, far = Math.hypot(dx, dz), f = far > 30 ? 1 : k;
      p.x += dx * f; p.y += (d.p[1] - p.y) * f; p.z += dz * f;
      g.rotation.y += Math.atan2(Math.sin(d.h - g.rotation.y), Math.cos(d.h - g.rotation.y)) * f;
      if (o.car) { g.rotation.x = d.rx || 0; g.rotation.z = d.rz || 0; }
      else { var walk = Math.min(1, far * 2); o.ph += dt * 9 * walk; G.pose(o.hum, o.ph, walk * .8, 0); }
      o.tag.position.set(p.x, p.y + (o.car ? 2.4 : 2.3), p.z);
    });
    requestAnimationFrame(frame);
  }

  sb.realtime.setAuth().then(function () {
    cells(); setInterval(cells, 1000); setInterval(send, 125); requestAnimationFrame(frame);
  });
})();
