/* Garage, registration, upgrades, parking, locks and theft. */
(function () {
  'use strict';
  var G = window.__mp; if (!G || !NET.me) return;
  var cars = {}, price = {}, offRoad = false, autoLock = true, prev = null;
  var ERR = { insufficient_funds: 'پول کافی نداری', locked: 'قفل است؛ شیشه را بزن', too_soon: 'کمی صبر کن', too_far: 'خیلی دوری', in_use: 'دست کس دیگری است', max_level: 'آخرین سطح است', not_available: 'در دسترس نیست', destroyed: 'این ماشین منفجر شده', not_owner: 'این ماشین دیگر مال تو نیست', not_for_sale: 'ماشین پیش‌فرض بازیکن قابل ثبت نیست', garage_wait: 'هر ۱۰ دقیقه یک بار می‌توانی ماشین انتخاب کنی' };
  function rpc(f, a) { return NET.sb.rpc(f, a).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function fail(e) { G.toast(ERR[e.message] || 'خطا: ' + e.message, 3); }
  function money(v) { NET.me.money = Number(v); G.setMoney(0); }
  function find(id) { return cars[id] || G.V.find(function (c) { return c.srv && c.srv.id === id; }); }
  function busyWith(c) { var P = G.player; return c === P.car || (P.anim && P.anim.car === c); }
  function gone(c) { if (c && !busyWith(c) && G.V.indexOf(c) >= 0) G.removeV(c); }
  function ratio(c) { return c.dead ? 0 : Math.round(Math.max(0, Math.min(1, c.hp / c.hpMax)) * 100) / 100; }
  function dress(c, v) {
    c.srv = v; c.reg = true; if (v.owner) c.owner = v.owner; cars[v.id] = c;
    if (own(c)) c.locked = false; /* never offer glass breaking on my own car */
    c.up = Object.assign({ turbo: 0, tire: 0, nos: 0 }, c.up || {}, v.up || {});
    G.setPaint(c, v.color); G.setEng(c, v.eng || 0); if (v.tint !== null && v.tint !== undefined) G.applyTint(c, v.tint);
  }
  function hurtTo(c, hp) { if (typeof hp === 'number' && hp < c.hp / c.hpMax) c.hp = hp * c.hpMax; }
  function build(v, x, z, h) {
    var mi = G.MODS.findIndex(function (m) { return m.id === v.model; }); if (mi < 0) return null;
    var c = G.makeCar(mi, v.color); G.place(c, x, z, h); c.type = 'parked'; dress(c, v); hurtTo(c, v.hp); c.seen = v.hp; return c;
  }
  function own(c) { return !!c.srv && c.owner === NET.me.id; }
  function at(c, lock) { return { p_id: c.srv.id, p_x: c.pos.x, p_y: c.pos.y, p_z: c.pos.z, p_h: c.h, p_hp: ratio(c), p_lock: lock }; }
  /* leave the car where it stands; it keeps its owner */
  function leave(c) {
    c.busy = true; c.ctl = false;
    return rpc('leave_vehicle', at(c, autoLock)).then(function (ok) {
      if (ok) { c.slock = autoLock && own(c); c.locked = false; c.seen = ratio(c); }
    }).catch(fail).then(function () { c.busy = false; });
  }
  function lost(c) {
    if (!c) return; c.ctl = false; delete cars[c.srv.id];
    if (G.player.car === c) window.__eject(c);
    c.srv = null; c.reg = false; if (G.V.indexOf(c) >= 0) G.removeV(c);
  }

  /* one list from the server: every parked registered car */
  var syncing = false;
  function refresh() {
    if (syncing) return Promise.resolve(); syncing = true;
    return rpc('world_vehicles').then(function (list) {
      var seen = {};
      list.forEach(function (v) {
        seen[v.id] = 1; var c = cars[v.id];
        if (c && (c.ctl || c.busy || busyWith(c))) return;
        if (c && G.V.indexOf(c) < 0) c = null;
        /* repaired since I last saw it: rebuild as healthy */
        if (c && v.hp > ratio(c) + .02 && v.hp > c.seen + .02) { G.removeV(c); c = null; }
        if (!c) c = build(v, v.x, v.z, v.h); else { G.place(c, v.x, v.z, v.h); hurtTo(c, v.hp); c.seen = v.hp; }
        if (c) { c.owner = v.owner; c.srv.source = v.source; c.slock = v.locked; c.locked = v.locked && !own(c); }
      });
      Object.keys(cars).forEach(function (id) {
        var c = cars[id]; if (seen[id] || c.ctl || c.busy || busyWith(c)) return;
        if (!c.dead) gone(c); delete cars[id];
      });
    }).catch(function () {}).then(function () { syncing = false; });
  }

  /* shots and crashes on a parked car */
  setInterval(function () {
    Object.keys(cars).forEach(function (id) {
      var c = cars[id]; if (c.ctl || c.busy || busyWith(c)) return;
      var f = ratio(c); if (f < c.seen - .005) { c.seen = f; rpc('hit_parked', { p_id: id, p_hp: f }).catch(function () {}); }
    });
  }, 700);

  /* my GTO is placed next to the start point; the server keeps a single copy */
  function starter() {
    var red = G.V.find(function (c) { return !c.srv && !c.ghost && c.type === 'parked' && Math.hypot(c.pos.x - 34, c.pos.z - 8) < 1; });
    var x = 34 + (parseInt(NET.me.id.slice(0, 2), 16) % 5) * 6;
    return rpc('starter_place', { p_model: 'gto', p_color: 11741994, p_x: x, p_z: 8, p_h: Math.PI / 2 }).then(function () { gone(red); });
  }

  /* garage menu */
  var btn = document.createElement('button'), box = document.createElement('div');
  btn.textContent = 'گاراژ';
  btn.style.cssText = 'position:fixed;top:30%;left:12px;z-index:60;font:600 14px Tahoma,sans-serif;padding:8px 14px;border:0;border-radius:10px;background:#000b;color:#fff';
  box.style.cssText = 'position:fixed;inset:8% 15%;z-index:70;display:none;overflow:auto;direction:rtl;background:#0b1118ee;color:#fff;border-radius:14px;padding:14px;font:14px Tahoma,sans-serif';
  document.body.appendChild(btn); document.body.appendChild(box);
  ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'mousedown'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
  function item(text, fn) {
    var b = document.createElement('button'); b.textContent = text;
    b.style.cssText = 'display:block;width:100%;margin:5px 0;padding:10px;border:0;border-radius:8px;font:inherit';
    b.onclick = fn; box.appendChild(b);
  }
  /* 10 minute limit: the time comes from the server, so reloading does not skip it */
  var waitUntil = 0;
  function syncWait() { return rpc('garage_wait_left').then(function (n) { waitUntil = Date.now() + (n || 0) * 1000; }); }
  function waitText() {
    var n = Math.ceil((waitUntil - Date.now()) / 1000);
    return n > 0 ? Math.floor(n / 60) + ':' + ('0' + n % 60).slice(-2) : '';
  }
  setInterval(function () {
    var t = waitText(); btn.textContent = t ? 'گاراژ ⏳ ' + t : 'گاراژ';
    var w = box.querySelector('#gwait'); if (w) w.textContent = t ? 'اسپان بعدی تا ' + t : 'اسپان آماده است';
  }, 500);
  function open() {
    Promise.all([rpc('get_me'), syncWait()]).then(function (r) {
      var me = r[0]; NET.me.vehicles = me.vehicles; box.textContent = ''; box.style.display = 'block';
      item('بستن', function () { box.style.display = 'none'; });
      item('قفل خودکار هنگام پیاده شدن: ' + (autoLock ? 'روشن' : 'خاموش'), function () { autoLock = !autoLock; open(); });
      var w = document.createElement('div'); w.id = 'gwait'; w.textContent = waitText() ? 'اسپان بعدی تا ' + waitText() : 'اسپان آماده است'; box.appendChild(w);
      if (!me.vehicles.length) item('هنوز ماشینی ثبت نکرده‌ای', function () {});
      me.vehicles.forEach(function (v) {
        var m = G.MODS.find(function (x) { return x.id === v.model; }); if (!m) return;
        var name = (m.name || v.model) + (v.source === 'starter' ? ' (پیش‌فرض)' : '');
        item('اسپان ' + name, function () { spawn(v); });
        item('حذف از نقشه: ' + name, function () { remove(v); });
      });
    }).catch(fail);
  }
  btn.onclick = open;
  function remove(v) {
    var c = cars[v.id];
    if (c && busyWith(c)) return G.toast('اول پیاده شو', 2);
    rpc('remove_vehicle', { p_id: v.id }).then(function () {
      if (c) { c.ctl = false; gone(c); delete cars[v.id]; }
      G.toast('ماشین از نقشه حذف شد', 2);
    }).catch(fail);
  }
  var spawning = false;
  function spawn(v) {
    var P = G.player; if (P.mode !== 'foot') return G.toast('اول پیاده شو', 2);
    var s = G.laneSpot(G.LANE); if (!s || spawning) return; spawning = true;
    rpc('garage_take', { p_id: v.id, p_x: s.x, p_z: s.z, p_h: s.h, p_lock: autoLock }).then(function (d) {
      var c = cars[d.id];
      if (c && G.V.indexOf(c) >= 0) { c.ctl = false; G.place(c, s.x, s.z, s.h); c.vx = c.vz = c.v = 0; dress(c, d); hurtTo(c, d.hp); }
      else c = build(d, s.x, s.z, s.h);
      if (!c) return;
      c.type = 'parked'; c.slock = autoLock; c.locked = false; c.seen = ratio(c);
      P.pos.x = s.x + Math.cos(s.h) * 2.5; P.pos.z = s.z - Math.sin(s.h) * 2.5;
      offRoad = true; /* tells the server this jump is a spawn */
      box.style.display = 'none';
      return syncWait();
    }).catch(function (e) { fail(e); open(); }).then(function () { spawning = false; });
  }

  /* register: an NPC car becomes yours; a player's car moves to your list and leaves theirs */
  var registering = false;
  window.__regLabel = function (c) {
    if (!c.srv) return 'ثبت به‌عنوان ماشین من ($250)';
    return own(c) ? '' : 'مال بازیکن دیگر — ثبت به نام من' + (price[c.srv.model] ? ' ($' + price[c.srv.model] + ')' : '');
  };
  window.__register = function (c) {
    if (registering || (c.srv && own(c))) return; registering = true; c.busy = true;
    var p = c.srv ? rpc('register_current', { p_id: c.srv.id }) : rpc('register_npc_vehicle', { p_model: c.model.id, p_color: c.paintHex });
    var fresh = !c.srv;
    p.then(function (d) {
      money(d.money); d.vehicle.owner = NET.me.id; dress(c, d.vehicle); fixMenu(); G.toast('ماشین ثبت شد', 3);
      if (!fresh) return;
      /* take the driver's seat on the server (no spawn cooldown) */
      return rpc('enter_vehicle', { p_id: d.vehicle.id, p_break: false }).then(function () {
        if (G.player.car === c) { c.ctl = true; return; }
        return leave(c);
      });
    }).catch(fail).then(function () { registering = false; c.busy = false; });
  };
  /* register button and title must follow the real owner */
  var gb = document.getElementById('gbody');
  function fixMenu() {
    var c = G.player.car; if (!gb || !c) return;
    var b = gb.querySelector('[data-a="reg"]'), t = gb.querySelector('.gt');
    if (b) b.style.display = c.srv && (own(c) || c.srv.source === 'starter') ? 'none' : '';
    if (t && c.srv) {
      var s = t.textContent.replace(/ ★ ثبت‌شده| — مال بازیکن دیگر/g, '').replace('  —  ', (own(c) ? ' ★ ثبت‌شده' : ' — مال بازیکن دیگر') + '  —  ');
      if (s !== t.textContent) t.textContent = s;
    }
  }
  if (gb) new MutationObserver(fixMenu).observe(gb, { childList: true });
  /* only the owner may change or repair a registered car */
  window.__up = function (c, kind, value) {
    if (!c.srv || kind === 'reg') return false;
    if (!own(c)) { G.toast('این ماشین مال بازیکن دیگری است؛ اول ثبتش کن', 3); return true; }
    if (!/^(paint|tint|eng|turbo|tire|nos)$/.test(kind)) return false;
    rpc('buy_upgrade', { p_vehicle_id: c.srv.id, p_kind: kind, p_value: Number(value) || 0 })
      .then(function (d) { money(d.money); d.vehicle.owner = NET.me.id; var hp = c.hp; dress(c, d.vehicle); c.hp = hp; G.sfxCash(); G.toast('انجام شد', 2); }).catch(fail);
    return true;
  };

  var passing = false, entering = false;
  window.__mine = own;
  window.__enter = function (c) {
    if (c.ghost) { window.__take(c); return false; }
    if (passing || !c.srv || c.ctl) return false;
    var P = G.player;
    if (P.mode === 'anim') { P.mode = 'foot'; P.anim = null; }
    if (entering) return true; entering = true; c.busy = true;
    rpc('enter_vehicle', { p_id: c.srv.id, p_break: !!c.slock }).then(function (v) {
      c.ctl = true; c.locked = c.slock = false; c.owner = v.owner; c.srv = v; hurtTo(c, v.hp);
      if (P.mode !== 'foot') return;
      passing = true; G.startEnter(c); passing = false;
    }).catch(fail).then(function () {
      entering = false; c.busy = false;
      if (c.ctl && !busyWith(c)) return leave(c);
    });
    return true;
  };
  window.__glass = function () {};

  NET.sb.realtime.setAuth().then(function () {
    NET.sb.channel('user:' + NET.me.id, { config: { private: true } })
      .on('broadcast', { event: 'stolen' }, function () { G.toast('ماشینت توسط بازیکن دیگری گرفته شد!', 5); refresh(); })
      .on('broadcast', { event: 'vehicle_lost' }, function () { G.toast('ماشینت به نام بازیکن دیگری ثبت شد', 5); refresh().then(function () { fixMenu(); if (box.style.display !== 'none') open(); }); })
      .on('broadcast', { event: 'vehicle_reclaimed' }, function (m) { var c = cars[m.payload.vehicle_id]; if (c && c.ctl) { lost(c); G.toast('مالک، ماشینش را پس گرفت', 4); } })
      .subscribe();
    var soon = function () { setTimeout(refresh, 300); };
    NET.sb.channel('world', { config: { private: true } }).on('broadcast', { event: 'parked' }, soon).on('broadcast', { event: 'unlocked' }, soon).on('broadcast', { event: 'destroyed' }, soon).subscribe();
  });

  /* leaving a car (on foot again, or it exploded) */
  setInterval(function () {
    var P = G.player, c = P.mode === 'car' ? P.car : null;
    if (prev && prev !== c && P.mode === 'foot') { var o = prev; prev = null; if (o.srv && o.ctl) leave(o); }
    if (c) { prev = c; if (c.srv && !c.ctl && !c.busy) c.ctl = true; }
  }, 200);
  /* keep the driven car and my position fresh */
  setInterval(function () {
    var P = G.player, c = P.mode === 'car' ? P.car : null;
    if (c && c.srv && c.ctl && !c.busy) {
      var a = at(c, false); delete a.p_lock;
      rpc('tick_vehicle', a).then(function (ok) { if (!ok && G.player.car === c && c.ctl) lost(c); }).catch(function () {});
    }
    if (P.mode !== 'foot' && !c) { if (P.mode !== 'anim') offRoad = true; return; }
    if (c && !(c.srv && c.ctl)) { offRoad = true; return; }
    var ready = offRoad && !c ? rpc('spawn_on_foot') : Promise.resolve();
    offRoad = false;
    var p = c ? c.pos : P.pos;
    ready.then(function () {
      return rpc('report_pos', { p_token: NET.token, p_x: p.x, p_y: p.y, p_z: p.z, p_speed: c ? Math.min(999, Math.hypot(c.vx, c.vz)) : 0, p_vehicle_id: c ? c.srv.id : null });
    }).then(function (r) { if (r && r.ok === false) location.reload(); }).catch(function () {});
  }, 1500);
  setInterval(refresh, 3000);
  rpc('get_catalog').then(function (l) { l.forEach(function (m) { price[m.id] = m.player_cost; }); }).catch(function () {});
  syncWait().catch(function () {});
  rpc('reset_my_damage').then(starter).catch(fail).then(refresh);
})();
