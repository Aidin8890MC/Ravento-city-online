/* Shared map: see other players on foot / in cars. */
(function () {
  'use strict';
  var G = window.__mp, sb = NET.sb, T = THREE;
  if (!G || !NET.me) return;
  var CELL = 300, chans = {}, others = {}, myCell = '', lastSend = 0, lastKey = '', lastCar = null, lastShot = 0;
  var r2 = function (n) { return Math.round(n * 100) / 100; };

  function label(name) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    var x = cv.getContext('2d'); x.font = 'bold 34px sans-serif'; x.textAlign = 'center';
    x.lineWidth = 6; x.strokeStyle = '#000'; x.strokeText(name, 128, 44); x.fillStyle = '#fff'; x.fillText(name, 128, 44);
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
    s.scale.set(2, .5, 1); return s;
  }
  function mkCar(model, color) {
    var mi = -1; for (var i = 0; i < G.MODS.length; i++) if (G.MODS[i].id === model) mi = i;
    if (mi < 0) return null;
    var c = G.makeCar(mi, color), k = G.V.indexOf(c); if (k >= 0) G.V.splice(k, 1);
    return c;
  }
  function dropCar(c) { if (c) { G.scene.remove(c.g); c.mats.forEach(function (x) { x.dispose(); }); } }
  /* the car a player left behind */
  function parked(o, v) {
    var key = v ? v.m + ':' + v.c : '';
    if (key !== o.pkey) { dropCar(o.park); o.park = v ? mkCar(v.m, v.c) : null; o.pkey = key; }
    if (o.park) { o.park.g.position.fromArray(v.p); o.park.g.rotation.y = v.h; }
  }
  function drop(o) {
    if (o.car) { G.scene.remove(o.car.g); o.car.mats.forEach(function (m) { m.dispose(); }); o.car = null; }
    if (o.hum) { G.scene.remove(o.hum.g); o.hum = null; }
  }
  function remove(id) { var o = others[id]; if (!o) return; drop(o); parked(o, null); G.scene.remove(o.tag); o.tag.material.map.dispose(); o.tag.material.dispose(); delete others[id]; }

  function onState(m) {
    var d = m.payload; if (!d || d.id === NET.me.id || !Array.isArray(d.p)) return;
    var o = others[d.id];
    if (!o) { o = others[d.id] = { tag: label(String(d.u).slice(0, 16)), car: null, hum: null, key: '', ph: 0 }; G.scene.add(o.tag); }
    var key = d.m ? d.m + ':' + d.c : 'foot';
    if (key !== o.key) {
      drop(o); o.key = key;
      o.gun = null; o.car = d.m ? mkCar(d.m, d.c) : null;
      if (!o.car) { o.hum = G.makeHuman('male', { id: 99, shift: 0, hue: 0, tint: .5, val: 1.15 }); G.scene.add(o.hum.g); }
      (o.car || o.hum).g.position.fromArray(d.p);
    }
    parked(o, d.v);
    if (o.hum) {
      if (d.w >= 0 && !o.gun) o.gun = G.attachGun(o.hum);
      if (o.gun) o.gun.guns.forEach(function (g, i) { g.visible = d.w === i; });
    }
    var t = performance.now(), el = o.to ? (t - o.seen) / 1000 : 0;
    o.vx = el > .02 && el < .6 ? (d.p[0] - o.to.p[0]) / el : 0; o.vz = el > .02 && el < .6 ? (d.p[2] - o.to.p[2]) / el : 0;
    o.to = d; o.seen = t;
  }

  /* ---- combat ---- */
  var V3 = function (a) { return new T.Vector3(a[0], a[1], a[2]); };
  var arr = function (v) { return [r2(v.x), r2(v.y), r2(v.z)]; };
  var carBox = new T.Box3(new T.Vector3(-1.1, 0, -2.4), new T.Vector3(1.1, 1.8, 2.4));
  var manBox = new T.Box3(new T.Vector3(-.4, 0, -.4), new T.Vector3(.4, 1.9, .4));
  function emitNet(ev, d) { var ch = chans[myCell]; if (ch && ch.state === 'joined') { d.id = NET.me.id; ch.send({ type: 'broadcast', event: ev, payload: d }); } }
  /* called by fire(): returns the hit point if a remote player is closer than the local hit */
  window.__shot = function (from, dir, maxT, muzzle, end, dmg) {
    var best = null, bt = maxT, who = null;
    Object.keys(others).forEach(function (id) {
      var o = others[id], obj = o.car || o.hum; if (!obj) return;
      obj.g.updateMatrixWorld(true);
      var inv = obj.g.matrixWorld.clone().invert(), ray = new T.Ray(from.clone(), dir.clone()).applyMatrix4(inv);
      var h = ray.intersectBox(o.car ? carBox : manBox, new T.Vector3()); if (!h) return;
      h.applyMatrix4(obj.g.matrixWorld); var t = h.distanceTo(from);
      if (t < bt) { bt = t; best = h; who = id; }
    });
    var now = performance.now();
    if (now - lastShot > 200) { lastShot = now; emitNet('f', { a: arr(muzzle), b: arr(best || end) }); } /* fewer messages on auto fire */
    if (who) { emitNet('h', { to: who, d: dmg }); G.emit(others[who].car ? 'spark' : 'blood', best, 6, 3, 1.5, .05, .5, 9); G.sfxHit(G.camDist(best)); }
    return best;
  };
  function onShot(m) {
    var d = m.payload; if (!others[d.id]) return;
    var a = V3(d.a); G.tracer(a, V3(d.b)); G.flash(a); G.sfxShot(G.camDist(a), 0);
  }
  var hits = {};
  function onHit(m) {
    var d = m.payload, t = performance.now(); if (d.to !== NET.me.id || !others[d.id] || t - (hits[d.id] || 0) < 80) return;
    hits[d.id] = t;
    var n = Math.max(0, Math.min(60, +d.d || 0)), P = G.player;
    if (P.mode === 'car' && P.car) { G.damageCar(P.car, n * .25); G.hurt(n * .35); } else G.hurt(n);
  }

  /* ---- collisions: each side resolves and damages its own car ---- */
  var lastBump = 0;
  function ends(x, z, h) { var sx = Math.sin(h) * 1.3, sz = Math.cos(h) * 1.3; return [[x + sx, z + sz], [x - sx, z - sz]]; }
  function collide(o, now) {
    var P = G.player, g = o.car.g.position;
    if (P.mode === 'foot') {
      var sp = Math.hypot(o.vx || 0, o.vz || 0);
      if (sp > 5 && now - lastBump > 900 && Math.hypot(P.pos.x - g.x, P.pos.z - g.z) < 1.7) { lastBump = now; G.hurt(Math.min(90, sp * 4)); }
      return;
    }
    var c = P.car; if (P.mode !== 'car' || !c || Math.abs(c.pos.y - g.y) > 2 || Math.hypot(c.pos.x - g.x, c.pos.z - g.z) > 5) return;
    var mine = ends(c.pos.x, c.pos.z, c.g.rotation.y), his = ends(g.x, g.z, o.car.g.rotation.y), deep = 0, nx = 0, nz = 0, px = 0, pz = 0;
    mine.forEach(function (a) { his.forEach(function (b) {
      var dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz) || .01;
      if (2.1 - l > deep) { deep = 2.1 - l; nx = dx / l; nz = dz / l; px = (a[0] + b[0]) / 2; pz = (a[1] + b[1]) / 2; }
    }); });
    if (!deep) return;
    c.pos.x += nx * deep * .6; c.pos.z += nz * deep * .6;
    var vn = (c.vx - (o.vx || 0)) * nx + (c.vz - (o.vz || 0)) * nz; if (vn >= 0) return;
    c.vx -= .8 * vn * nx; c.vz -= .8 * vn * nz;
    if (-vn > 4 && now - lastBump > 500) { lastBump = now; G.sfxCrash(-vn, 0); G.damageCar(c, -vn * 3, new T.Vector3(px, c.pos.y + .7, pz), new T.Vector3(nx, 0, nz), true); }
  }

  /* ---- same people and traffic: the nearby player with the lowest id is the host ---- */
  var ids = new WeakMap(), nextId = 1, npcMap = new Map(), carMap = new Map(), host = null, lastWorld = 0;
  var NR = 80, CR = 100;
  function here() { var P = G.player; return P.mode === 'car' && P.car ? P.car.pos : P.pos; }
  function dist(x, z) { var p = here(); return Math.hypot(x - p.x, z - p.z); }
  function idOf(o) { if (!ids.has(o)) ids.set(o, nextId++); return ids.get(o); }
  function isTraffic(c) { return c.type === 'traffic' && c.hasDriver && !c.dead && c !== G.player.car; }
  function findHost() {
    var best = NET.me.id;
    Object.keys(others).forEach(function (id) { var o = others[id]; if (o.to && id < best && dist(o.to.p[0], o.to.p[2]) < (id === host ? 180 : 140)) best = id; });
    return best === NET.me.id ? null : best;
  }
  function release() {
    npcMap.forEach(function (n) { n.net = false; }); carMap.forEach(function (c) { c.net = false; c.cruise = 11; });
    npcMap.clear(); carMap.clear();
  }
  function world() {
    var h = findHost(); if (h !== host) { release(); host = h; }
    if (host) { if (performance.now() - lastWorld > 3000) release(); return; }
    if (!Object.keys(others).some(function (id) { var o = others[id]; return o.to && dist(o.to.p[0], o.to.p[2]) < 180; })) return;
    var near = function (list, pos, r) { return list.filter(function (o) { var p = pos(o); return dist(p.x, p.z) < r; }).sort(function (a, b) { return dist(pos(a).x, pos(a).z) - dist(pos(b).x, pos(b).z); }).slice(0, 25); };
    var n = near(G.NPC.filter(function (o) { return o.state === 'walk'; }), function (o) { return o.hm.g.position; }, NR)
      .map(function (o) { var p = o.hm.g.position; return [idOf(o), r2(p.x), r2(p.z), r2(o.facing), r2(o.spd)]; });
    var c = near(G.V.filter(isTraffic), function (o) { return o.pos; }, CR)
      .map(function (o) { return [idOf(o), o.model.id, o.paintHex, r2(o.pos.x), r2(o.pos.z), r2(o.h)]; });
    emitNet('n', { n: n, c: c });
  }
  function onWorld(msg) {
    var d = msg.payload; if (d.id !== host || !Array.isArray(d.n) || !Array.isArray(d.c)) return;
    lastWorld = performance.now();
    var seen = new Set(), used = new Set(npcMap.values());
    d.n.forEach(function (e) {
      seen.add(e[0]);
      var o = npcMap.get(e[0]);
      if (o && G.NPC.indexOf(o) < 0) { npcMap.delete(e[0]); o = null; }
      if (!o) {
        o = G.NPC.find(function (x) { return x.state === 'walk' && !x.net && !used.has(x); }) || G.addNPC(true);
        if (!o) return;
        npcMap.set(e[0], o); used.add(o); o.net = true; o.hm.g.position.x = e[1]; o.hm.g.position.z = e[2];
      }
      o.to = e; o.netSpd = e[4];
    });
    npcMap.forEach(function (o, k) { if (!seen.has(k)) { npcMap.delete(k); if (o.state === 'walk') G.removeNPC(o); } });
    var made = 0; seen = new Set();
    d.c.forEach(function (e) {
      seen.add(e[0]);
      var c = carMap.get(e[0]);
      if (c && G.V.indexOf(c) < 0) { carMap.delete(e[0]); c = null; }
      if (!c) {
        var mi = G.MODS.findIndex(function (x) { return x.id === e[1]; });
        if (mi < 0 || made >= 3) return; /* a few per packet, to avoid a stutter */
        made++; c = G.makeCar(mi, e[2]); G.place(c, e[3], e[4], e[5]); c.type = 'traffic'; c.hasDriver = true; c.cruise = 0; c.dir = { x: Math.sin(e[5]), z: Math.cos(e[5]) };
        c.net = true; carMap.set(e[0], c);
      }
      c.to = e;
    });
    carMap.forEach(function (c, k) { if (!seen.has(k)) { carMap.delete(k); if (isTraffic(c)) G.removeV(c); } });
    /* drop local-only ones close to me */
    var mine = new Set(npcMap.values()), cars = new Set(carMap.values());
    if (d.n.length < 25) G.NPC.slice().forEach(function (o) { var p = o.hm.g.position; if (o.state === 'walk' && !mine.has(o) && dist(p.x, p.z) < NR - 20) G.removeNPC(o); });
    if (d.c.length < 25 && made < 3) G.V.slice().forEach(function (c) { if (isTraffic(c) && !cars.has(c) && !c.reg && dist(c.pos.x, c.pos.z) < CR - 25) G.removeV(c); });
  }
  function follow(k) {
    npcMap.forEach(function (o) {
      if (o.state !== 'walk') { o.net = false; return; }
      var p = o.hm.g.position, e = o.to; o.net = true; p.x += (e[1] - p.x) * k; p.z += (e[2] - p.z) * k; o.facing = e[3];
    });
    carMap.forEach(function (c) {
      if (!isTraffic(c)) { c.net = false; return; }
      var e = c.to; c.pos.x += (e[3] - c.pos.x) * k; c.pos.z += (e[4] - c.pos.z) * k;
      c.h += Math.atan2(Math.sin(e[5] - c.h), Math.cos(e[5] - c.h)) * k; c.vx = c.vz = c.v = 0;
      c.g.position.x = c.pos.x; c.g.position.z = c.pos.z; c.g.rotation.y = c.h;
    });
  }

  function send() {
    var ch = chans[myCell], P = G.player, now = performance.now();
    if (!ch || ch.state !== 'joined' || (P.mode !== 'car' && P.mode !== 'foot')) return;
    var c = P.mode === 'car' ? P.car : null, pos = c ? c.pos : P.pos;
    var d = { id: NET.me.id, u: NET.me.username, p: [r2(pos.x), r2(pos.y), r2(pos.z)], h: r2(c ? c.g.rotation.y : P.hum.g.rotation.y) };
    if (c) { d.m = c.model.id; d.c = c.paintHex; d.rx = r2(c.g.rotation.x); d.rz = r2(c.g.rotation.z); if (c.dead) d.x = 1; lastCar = c; }
    else {
      d.w = P.weapon;
      if (lastCar && !lastCar.dead && G.V.indexOf(lastCar) >= 0) d.v = { m: lastCar.model.id, c: lastCar.paintHex, p: [r2(lastCar.pos.x), r2(lastCar.pos.y), r2(lastCar.pos.z)], h: r2(lastCar.g.rotation.y) };
    }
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
      if (!chans[t]) chans[t] = sb.channel(t, { config: { private: true, broadcast: { self: false } } }).on('broadcast', { event: 's' }, onState).on('broadcast', { event: 'f' }, onShot).on('broadcast', { event: 'h' }, onHit).on('broadcast', { event: 'n' }, onWorld).subscribe();
    });
    Object.keys(chans).forEach(function (t) { if (!want[t]) { sb.removeChannel(chans[t]); delete chans[t]; } });
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(.1, (now - last) / 1000); last = now;
    var k = 1 - Math.exp(-dt * 12);
    Object.keys(others).forEach(function (id) {
      var o = others[id]; if (now - o.seen > 15000) return remove(id);
      var d = o.to, obj = o.car || o.hum, g = obj.g, p = g.position;
      var age = Math.min(.3, (now - o.seen) / 1000); /* predict a little between packets */
      var dx = d.p[0] + (o.vx || 0) * age - p.x, dz = d.p[2] + (o.vz || 0) * age - p.z, far = Math.hypot(dx, dz), f = far > 30 ? 1 : k;
      p.x += dx * f; p.y += (d.p[1] - p.y) * f; p.z += dz * f;
      g.rotation.y += Math.atan2(Math.sin(d.h - g.rotation.y), Math.cos(d.h - g.rotation.y)) * f;
      if (o.car) { g.rotation.x = d.rx || 0; g.rotation.z = d.rz || 0; }
      else { var walk = Math.min(1, far * 2); o.ph += dt * 9 * walk; G.pose(o.hum, o.ph, walk * .8, 0); }
      if (o.car) { collide(o, now); if (d.x && Math.random() < .2) G.emit('fire', p.clone().setY(p.y + 1), 3, 2, 2, .5, .7, -2); }
      o.tag.position.set(p.x, p.y + (o.car ? 2.4 : 2.3), p.z);
    });
    follow(1 - Math.exp(-dt * 8));
    requestAnimationFrame(frame);
  }

  sb.realtime.setAuth().then(function () {
    cells(); setInterval(cells, 1000); setInterval(send, 125); setInterval(world, 250); requestAnimationFrame(frame);
  });
})();
