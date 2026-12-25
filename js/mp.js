/* Shared map: see other players on foot / in cars. */
(function () {
  'use strict';
  var G = window.__mp, sb = NET.sb, T = THREE;
  if (!G || !NET.me) return;
  var CELL = 300, chans = {}, others = {}, myCell = '', lastSend = 0, lastKey = '', lastCar = null, lastShot = 0;
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  var lastAir = null;
  var isAir = function (id) { return /^(f22|fighter2|heli)$/.test(id); };
  function mkAir(model) { var a = G.makeAir(model); G.AIR.splice(G.AIR.indexOf(a), 1); return a; }
  /* a spawned aircraft comes in from far away and lands at (x, z) */
  window.__fly = function (a, x, z, h, done) {
    var t0 = performance.now(); a.yaw = h; a.state = 'arriving';
    (function step() {
      var k = Math.min(1, (performance.now() - t0) / 7000), left = (1 - k) * (1 - k);
      a.pos.set(x - Math.sin(h) * 700 * left, 180 * left, z - Math.cos(h) * 700 * left);
      a.pitch = 0; a.roll = 0; G.airOrient(a);
      if (k < 1) return requestAnimationFrame(step);
      if (a.state === 'arriving') a.state = 'parked';
      if (done) done();
    })();
  };
  window.__hide = {};
  window.__arrive = function (d) { emitNet('a', d); };
  function onArrive(m) {
    var d = m.payload; if (!others[d.id] || !isAir(d.m)) return;
    window.__hide[d.v] = performance.now() + 7200;
    var a = mkAir(d.m); window.__fly(a, +d.x, +d.z, +d.h, function () { G.scene.remove(a.g); });
  }
  /* an unregistered aircraft a player left somewhere */
  function left(o, v) {
    var key = v ? v.m + ':' + v.p.join() : '';
    if (key === o.akey) return; o.akey = key;
    if (o.plane && o.plane !== G.player.jet && !o.plane.srv && o.plane.ghost) G.removeAir(o.plane);
    o.plane = null;
    if (v && isAir(v.m)) { o.plane = G.makeAir(v.m); o.plane.pos.fromArray(v.p); o.plane.yaw = v.h; o.plane.ghost = o.uid; G.airOrient(o.plane); }
  }
  window.__takeAir = function (a) {
    var o = others[a.ghost]; if (o && o.plane === a) o.plane = null;
    emitNet('t2', { to: a.ghost }); a.ghost = null;
  };
  function onTakeAir(m) {
    var d = m.payload; if (d.to !== NET.me.id || !lastAir || lastAir === G.player.jet) return;
    if (!lastAir.srv) G.removeAir(lastAir); lastAir = null;
  }

  function label(name) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    var x = cv.getContext('2d'); x.font = 'bold 34px sans-serif'; x.textAlign = 'center';
    x.lineWidth = 6; x.strokeStyle = '#000'; x.strokeText(name, 128, 44); x.fillStyle = '#fff'; x.fillText(name, 128, 44);
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
    s.scale.set(2, .5, 1); return s;
  }
  function mkCar(model, color, pol) {
    if (isAir(model)) return mkAir(model);
    var mi = -1; for (var i = 0; i < G.MODS.length; i++) if (G.MODS[i].id === model) mi = i;
    if (mi < 0) return null;
    var c = G.makeCar(mi, color, pol), k = G.V.indexOf(c); if (k >= 0) G.V.splice(k, 1);
    return c;
  }
  function dropCar(c) {
    if (!c || c === G.player.car) return;
    if (G.V.indexOf(c) >= 0) G.removeV(c); else { if (c.drv) c.drv.off = 1; G.scene.remove(c.g); (c.mats || []).forEach(function (x) { x.dispose(); }); }
  }
  /* the car a player left behind */
  function parked(o, v) {
    var key = v ? v.m + ':' + v.c : '';
    if (key !== o.pkey) { dropCar(o.park); o.park = v ? mkCar(v.m, v.c) : null; o.pkey = key;
      /* a real car: solid, can be shot and taken */
      if (o.park) { G.V.push(o.park); o.park.type = 'parked'; o.park.reg = true; o.park.ghost = o.uid; } }
    if (o.park && o.park !== G.player.car) G.place(o.park, v.p[0], v.p[2], v.h);
  }
  function drop(o) {
    if (o.car) { G.scene.remove(o.car.g); (o.car.mats || []).forEach(function (m) { m.dispose(); }); o.car = null; }
    if (o.hum) { G.scene.remove(o.hum.g); o.hum = null; }
  }
  function remove(id) { var o = others[id]; if (!o) return; drop(o); parked(o, null); left(o, null); G.scene.remove(o.tag); o.tag.material.map.dispose(); o.tag.material.dispose(); delete others[id]; }

  function onState(m) {
    var d = m.payload; if (!d || d.id === NET.me.id || !Array.isArray(d.p)) return;
    var o = others[d.id];
    if (!o) { o = others[d.id] = { uid: d.id, tag: label(String(d.u).slice(0, 16)), car: null, hum: null, key: '', ph: 0 }; G.scene.add(o.tag); }
    var key = d.m ? d.m + ':' + d.c : 'foot';
    if (key !== o.key) {
      drop(o); o.key = key;
      o.gun = null; o.car = d.m ? mkCar(d.m, d.c) : null;
      if (!o.car) { o.hum = G.makeHuman('male', { id: 99, shift: 0, hue: 0, tint: .5, val: 1.15 }); G.scene.add(o.hum.g); }
      (o.car || o.hum).g.position.fromArray(d.p);
    }
    parked(o, d.v); left(o, d.va);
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
    if (P.mode === 'jet' && P.jet) G.damageAir(P.jet, n * 3); else if (P.mode === 'car' && P.car) { G.damageCar(P.car, n * .25); G.hurt(n * .35); } else G.hurt(n);
  }

  /* ---- collisions: each side resolves and damages its own car ---- */
  var lastBump = 0;
  function ends(x, z, h) { var sx = Math.sin(h) * 1.3, sz = Math.cos(h) * 1.3; return [[x + sx, z + sz], [x - sx, z - sz]]; }
  function collide(o, now) {
    var P = G.player, g = o.car.g.position;
    if (P.mode === 'foot') {
      if (Math.abs(P.pos.y - g.y) < 2) ends(g.x, g.z, o.car.g.rotation.y).forEach(function (e) {
        var dx = P.pos.x - e[0], dz = P.pos.z - e[1], l = Math.hypot(dx, dz) || .01;
        if (l < 1.3) { P.pos.x = e[0] + dx / l * 1.3; P.pos.z = e[1] + dz / l * 1.3; }
      });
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
    snap.clear();
    npcMap.forEach(function (n) { n.net = false; }); carMap.forEach(function (c) { c.net = false; c.cruise = 11; });
    npcMap.clear(); carMap.clear();
  }
  var snap = new Map();
  function frac(c) { return c.dead ? 0 : r2(Math.max(0, c.hp / c.hpMax)); }
  function kill(o) { if (o.state !== 'dead') { var p = o.hm.g.position.clone(); p.y = 1; G.damageNPC(o, 999, p, new T.Vector3(0, 0, 1), false); } }
  function hurtCar(c, f) { if (c.dead || !(f < frac(c))) return; if (f <= 0) G.explodeCar(c); else c.hp = f * c.hpMax; }
  /* non-host: tell the host what I killed or damaged */
  function report() {
    var k = [], c = [];
    npcMap.forEach(function (o, id) { if (o.state === 'dead' && o.to && !o.to[5]) k.push(id); });
    carMap.forEach(function (o, id) { if (o.to && frac(o) < o.to[6] - .02) c.push([id, frac(o)]); });
    if (k.length || c.length) emitNet('k', { to: host, k: k, c: c });
  }
  function onKill(m) {
    var d = m.payload; if (d.to !== NET.me.id || !others[d.id]) return;
    (d.k || []).forEach(function (id) { var o = snap.get(id); if (o && G.NPC.indexOf(o) >= 0) kill(o); });
    (d.c || []).forEach(function (e) { var o = snap.get(e[0]); if (o && G.V.indexOf(o) >= 0) hurtCar(o, +e[1]); });
  }
  /* police: everyone shows everyone else's chasers (visual only) */
  var cops = {};
  function police() {
    var near = function (p) { return dist(p.x, p.z) < 110; };
    var c = G.V.filter(function (o) { return o.type === 'police' && o !== G.player.car && near(o.pos); }).slice(0, 6)
      .map(function (o) { return ['c' + idOf(o), r2(o.pos.x), r2(o.pos.z), r2(o.h), o.model.id, o.paintHex]; });
    var n = G.NPC.filter(function (o) { return o.state === 'cop' && near(o.hm.g.position); }).slice(0, 8)
      .map(function (o) { var p = o.hm.g.position; return ['n' + idOf(o), r2(p.x), r2(p.z), r2(o.facing)]; });
    if ((c.length || n.length) && Object.keys(others).length) emitNet('p', { l: c.concat(n) });
  }
  function onPolice(m) {
    var d = m.payload; if (!others[d.id] || !Array.isArray(d.l)) return;
    d.l.forEach(function (e) {
      var key = d.id + e[0], q = cops[key];
      if (!q) {
        var car = e[4] ? mkCar(e[4], e[5], true) : null, hum = e[4] ? null : G.makeHuman('police');
        if (!car && !hum) return; if (hum) G.scene.add(hum.g);
        q = cops[key] = { car: car, hum: hum, ph: 0 }; (car || hum).g.position.set(e[1], car ? 0 : .08, e[2]);
      }
      q.to = e; q.seen = performance.now();
    });
  }
  function followPolice(k, dt) {
    var now = performance.now();
    Object.keys(cops).forEach(function (key) {
      var q = cops[key]; if (now - q.seen > 1500) { if (q.car) dropCar(q.car); else G.scene.remove(q.hum.g); delete cops[key]; return; }
      var g = (q.car || q.hum).g, dx = q.to[1] - g.position.x, dz = q.to[2] - g.position.z;
      g.position.x += dx * k; g.position.z += dz * k; g.rotation.y = q.to[3];
      if (q.hum) { var w = Math.min(1, Math.hypot(dx, dz) * 2); q.ph += dt * 14 * w; G.pose(q.hum, q.ph, w, 0); }
    });
  }
  function world() {
    police(); if (host) report();
    var h = findHost(); if (h !== host) { release(); host = h; }
    if (host) { if (performance.now() - lastWorld > 3000) release(); return; }
    if (!Object.keys(others).some(function (id) { var o = others[id]; return o.to && dist(o.to.p[0], o.to.p[2]) < 180; })) return;
    var near = function (list, pos, r) { return list.filter(function (o) { var p = pos(o); return dist(p.x, p.z) < r; }).sort(function (a, b) { return dist(pos(a).x, pos(a).z) - dist(pos(b).x, pos(b).z); }).slice(0, 25); };
    var n = near(G.NPC.filter(function (o) { return o.state === 'walk' || o.state === 'dead'; }), function (o) { return o.hm.g.position; }, NR)
      .map(function (o) { var p = o.hm.g.position; snap.set(idOf(o), o); return [idOf(o), r2(p.x), r2(p.z), r2(o.facing), r2(o.spd), o.state === 'dead' ? 1 : 0]; });
    var c = near(G.V.filter(function (o) { return isTraffic(o) || (snap.get(ids.get(o)) === o && o !== G.player.car && o.hp < o.hpMax); }), function (o) { return o.pos; }, CR)
      .map(function (o) { snap.set(idOf(o), o); return [idOf(o), o.model.id, o.paintHex, r2(o.pos.x), r2(o.pos.z), r2(o.h), frac(o)]; });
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
      o.to = e; o.netSpd = e[4]; if (e[5]) kill(o);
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
      c.to = e; hurtCar(c, e[6]);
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

  window.__forget = function () { lastCar = null; };
  window.__take = function (c) {
    var o = others[c.ghost]; if (o && o.park === c) o.park = null; /* keep pkey so it is not rebuilt */
    emitNet('t', { to: c.ghost }); c.ghost = null; c.reg = false;
  };
  function onTake(m) {
    var d = m.payload; if (d.to !== NET.me.id || !lastCar || lastCar === G.player.car) return;
    if (G.V.indexOf(lastCar) >= 0) G.removeV(lastCar);
    lastCar = null; G.toast('ماشینت توسط بازیکن دیگری گرفته شد!', 5);
  }

  function send() {
    var ch = chans[myCell], P = G.player, now = performance.now();
    if (!ch || ch.state !== 'joined' || (P.mode !== 'car' && P.mode !== 'foot' && P.mode !== 'jet')) return;
    var j = P.mode === 'jet' ? P.jet : null;
    if (j) {
      lastAir = j;
      var e = { id: NET.me.id, u: NET.me.username, p: [r2(j.pos.x), r2(j.pos.y), r2(j.pos.z)], h: r2(j.g.rotation.y), m: j.id, c: 0, air: 1, rx: r2(j.g.rotation.x), rz: r2(j.g.rotation.z) };
      var ek = JSON.stringify(e); if (ek === lastKey && now - lastSend < 1000) return;
      lastKey = ek; lastSend = now; ch.send({ type: 'broadcast', event: 's', payload: e }); return;
    }
    var c = P.mode === 'car' ? P.car : null, pos = c ? c.pos : P.pos;
    var d = { id: NET.me.id, u: NET.me.username, p: [r2(pos.x), r2(pos.y), r2(pos.z)], h: r2(c ? c.g.rotation.y : P.hum.g.rotation.y) };
    if (c) { d.m = c.model.id; d.c = c.paintHex; d.rx = r2(c.g.rotation.x); d.rz = r2(c.g.rotation.z); if (c.dead) d.x = 1; lastCar = c; }
    else {
      d.w = P.weapon;
      if (lastCar && !lastCar.srv && !lastCar.dead && G.V.indexOf(lastCar) >= 0) d.v = { m: lastCar.model.id, c: lastCar.paintHex, p: [r2(lastCar.pos.x), r2(lastCar.pos.y), r2(lastCar.pos.z)], h: r2(lastCar.g.rotation.y) };
    }
    var a = lastAir;
    if (a && !a.srv && a.state === 'parked' && G.AIR.indexOf(a) >= 0 && !(a.home && Math.hypot(a.pos.x - a.home.x, a.pos.z - a.home.z) < 5)) d.va = { m: a.id, p: [r2(a.pos.x), r2(a.pos.y), r2(a.pos.z)], h: r2(a.yaw) };
    var key = JSON.stringify(d); if (key === lastKey && now - lastSend < 1000) return;
    lastKey = key; lastSend = now;
    ch.send({ type: 'broadcast', event: 's', payload: d });
  }

  function cells() {
    var P = G.player, pos = P.mode === 'car' && P.car ? P.car.pos : (P.mode === 'jet' && P.jet ? P.jet.pos : P.pos);
    var cx = Math.floor(pos.x / CELL), cz = Math.floor(pos.z / CELL), want = {};
    for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) want['cell:' + (cx + a) + ':' + (cz + b)] = 1;
    myCell = 'cell:' + cx + ':' + cz;
    Object.keys(want).forEach(function (t) {
      if (!chans[t]) chans[t] = sb.channel(t, { config: { private: true, broadcast: { self: false } } }).on('broadcast', { event: 's' }, onState).on('broadcast', { event: 'f' }, onShot).on('broadcast', { event: 'h' }, onHit).on('broadcast', { event: 'n' }, onWorld).on('broadcast', { event: 'k' }, onKill).on('broadcast', { event: 'p' }, onPolice).on('broadcast', { event: 't' }, onTake).on('broadcast', { event: 'a' }, onArrive).on('broadcast', { event: 't2' }, onTakeAir).subscribe();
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
      if (o.car) { if (!d.air) collide(o, now); if (d.x && Math.random() < .2) G.emit('fire', p.clone().setY(p.y + 1), 3, 2, 2, .5, .7, -2); }
      o.tag.position.set(p.x, p.y + (o.car ? 2.4 : 2.3), p.z);
    });
    follow(1 - Math.exp(-dt * 8)); followPolice(1 - Math.exp(-dt * 8), dt);
    requestAnimationFrame(frame);
  }

  sb.realtime.setAuth().then(function () {
    cells(); setInterval(cells, 1000); setInterval(send, 125); setInterval(world, 250); requestAnimationFrame(frame);
  });
})();

/* chat */
(function () {
  'use strict';
  var G = window.__mp; if (!G || !window.NET || !NET.me) return;
  var sb = NET.sb, unread = 0;
  var ERR = { too_fast: 'کمی آهسته‌تر', spam: 'پیام تکراری یا لینک مجاز نیست', invalid_message: 'پیام باید ۱ تا ۲۰۰ نویسه باشد' };
  function el(tag, css, text) { var e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; }
  var font = 'font:600 14px Vazirmatn,Tahoma,sans-serif;';
  var btn = el('button', font + 'position:fixed;top:30%;left:100px;z-index:60;padding:8px 14px;border:0;border-radius:10px;background:#000b;color:#fff', 'چت');
  var box = el('div', font + 'position:fixed;top:4%;left:15%;right:15%;max-height:75%;z-index:80;display:none;flex-direction:column;gap:8px;direction:rtl;background:#0b1118ee;color:#fff;border-radius:14px;padding:10px');
  var form = el('form', 'display:flex;gap:6px'), inp = el('input', 'flex:1;min-width:0;font:inherit;padding:9px;border:0;border-radius:8px');
  var ok = el('button', 'font:inherit;padding:9px 14px;border:0;border-radius:8px;background:#2a6bb5;color:#fff', 'ارسال');
  var close = el('button', 'font:inherit;padding:9px 14px;border:0;border-radius:8px;background:#555;color:#fff', 'بستن');
  var list = el('div', 'overflow:auto;min-height:60px'); /* newest first, so the keyboard does not hide it */
  inp.maxLength = 200; inp.placeholder = 'پیام…'; ok.type = 'submit'; close.type = 'button';
  form.appendChild(inp); form.appendChild(ok); form.appendChild(close); box.appendChild(form); box.appendChild(list);
  document.body.appendChild(btn); document.body.appendChild(box);
  /* typing and touching the chat must not drive the game */
  ['keydown', 'keyup', 'pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(function (n) { box.addEventListener(n, function (e) { e.stopPropagation(); }); });
  function add(m) {
    var row = el('div', 'padding:4px 0;overflow-wrap:anywhere'), who = el('b', 'color:#2DD4BF', m.u + ': ');
    row.appendChild(who); row.appendChild(document.createTextNode(m.b)); list.insertBefore(row, list.firstChild);
    while (list.childNodes.length > 40) list.removeChild(list.lastChild);
  }
  function history() {
    sb.rpc('get_chat').then(function (r) { if (r.error) return G.toast('چت بارگذاری نشد', 3); list.textContent = ''; (r.data || []).forEach(add); });
  }
  btn.onclick = function () { box.style.display = 'flex'; unread = 0; btn.textContent = 'چت'; history(); };
  close.onclick = function () { inp.blur(); box.style.display = 'none'; };
  form.onsubmit = function (e) {
    e.preventDefault(); var t = inp.value.trim(); if (!t) return; ok.disabled = true;
    sb.rpc('send_chat', { p_body: t }).then(function (r) {
      ok.disabled = false;
      if (r.error) return G.toast(ERR[r.error.message] || 'پیام ارسال نشد', 3);
      inp.value = '';
    });
  };
  sb.realtime.setAuth().then(function () {
    sb.channel('chat', { config: { private: true } }).on('broadcast', { event: 'msg' }, function (e) {
      add(e.payload);
      if (box.style.display === 'none') btn.textContent = 'چت (' + (++unread) + ')';
    }).subscribe();
  });
})();
