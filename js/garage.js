/* Garage, registration, upgrades, parking, locks and theft. */
(function () {
  'use strict';
  var G = window.__mp; if (!G || !NET.me) return;
  var mine = null, parkedCars = {}, offRoad = false, autoLock = true, prev = null;
  var ERR = { insufficient_funds: 'پول کافی نداری', locked: 'قفل است؛ شیشه را بزن', too_soon: 'کمی صبر کن', too_far: 'خیلی دوری', in_use: 'دست کس دیگری است', max_level: 'آخرین سطح است', not_available: 'در دسترس نیست', garage_wait: 'هر ۱۰ دقیقه یک بار می‌توانی ماشین انتخاب کنی' };
  function rpc(f, a) { return NET.sb.rpc(f, a).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function fail(e) { G.toast(ERR[e.message] || 'خطا: ' + e.message, 3); }
  function money(v) { NET.me.money = Number(v); G.setMoney(0); }
  function find(id) { return G.V.find(function (c) { return c.srv && c.srv.id === id; }); }
  function gone(c) { if (c && c !== G.player.car && G.V.indexOf(c) >= 0) G.removeV(c); }
  function dress(c, v) {
    c.srv = v; c.reg = true;
    c.up = Object.assign({ turbo: 0, tire: 0, nos: 0 }, c.up || {}, v.up || {});
    G.setPaint(c, v.color); G.setEng(c, v.eng || 0); if (v.tint !== null && v.tint !== undefined) G.applyTint(c, v.tint);
  }
  function build(v, x, z, h) {
    var mi = G.MODS.findIndex(function (m) { return m.id === v.model; }); if (mi < 0) return null;
    var c = G.makeCar(mi, v.color); G.place(c, x, z, h); c.type = 'parked'; dress(c, v); return c;
  }

  /* damage is shared through the server, and cleared when the owner comes back into the game */
  var sent = {};
  function hurtTo(c, hp) { if (typeof hp === 'number' && hp < c.hp / c.hpMax) c.hp = hp * c.hpMax; }
  setInterval(function () {
    G.V.forEach(function (c) {
      if (!c.srv || !c.ctl) return;
      var f = c.dead ? 0 : Math.round(Math.max(0, Math.min(1, c.hp / c.hpMax)) * 100) / 100, id = c.srv.id;
      if (sent[id] === f || (sent[id] === undefined && f === 1)) return;
      sent[id] = f; rpc('set_vehicle_hp', { p_vehicle_id: id, p_hp: f }).catch(function () { delete sent[id]; });
    });
  }, 700);

  /* the car you start the game next to is yours */
  function starter() {
    var red = G.V.find(function (c) { return !c.srv && !c.ghost && c.type === 'parked' && Math.hypot(c.pos.x - 34, c.pos.z - 8) < 1; });
    if (!red) return Promise.resolve();
    var x = 34 + (parseInt(NET.me.id.slice(0, 2), 16) % 5) * 6; /* so players' starter cars do not overlap */
    return rpc('claim_starter', { p_model: red.model.id, p_color: red.paintHex }).then(function (v) {
      gone(red); if (!v) return;
      return rpc('spawn_vehicle', { p_vehicle_id: v.id }).then(function (d) {
        var car = build(d, x, 8, Math.PI / 2); if (!car) return;
        car.owner = NET.me.id; mine = car;
        return rpc('report_pos', { p_token: NET.token, p_x: x, p_y: 0, p_z: 8, p_speed: 0, p_vehicle_id: null })
          .then(function () { return rpc('park_vehicle', { p_vehicle_id: d.id, p_x: x, p_y: 0, p_z: 8, p_h: Math.PI / 2, p_locked: autoLock }); });
      });
    });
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
  function open() {
    rpc('get_me').then(function (me) {
      NET.me.vehicles = me.vehicles; box.textContent = ''; box.style.display = 'block';
      item('بستن', function () { box.style.display = 'none'; });
      item('قفل خودکار هنگام پیاده شدن: ' + (autoLock ? 'روشن' : 'خاموش'), function () { autoLock = !autoLock; open(); });
      if (!me.vehicles.length) item('هنوز ماشینی ثبت نکرده‌ای', function () {});
      me.vehicles.forEach(function (v) {
        var m = G.MODS.find(function (x) { return x.id === v.model; });
        if (m) item('اسپان ' + (m.name || v.model), function () { spawn(v); });
      });
    }).catch(fail);
  }
  btn.onclick = open;
  function spawn(v) {
    var P = G.player; if (P.mode !== 'foot') return G.toast('اول پیاده شو', 2);
    var s = G.laneSpot(G.LANE); if (!s) return;
    var old = find(v.id);
    var saved = (NET.me.vehicles || []).find(function (x) { return x.id === v.id; });
    if (old && old.dead || saved && saved.hp <= 0.02) return G.toast('این ماشین منفجر شده؛ یک بار خارج شو و دوباره بیا', 4);
    rpc('garage_spawn', { p_vehicle_id: v.id }).then(function (d) {
      /* the previous car stays where it was left, so it can be stolen */
      if (old && G.V.indexOf(old) >= 0) { mine = old; G.place(mine, s.x, s.z, s.h); mine.vx = mine.vz = mine.v = 0; dress(mine, d); }
      else mine = build(d, s.x, s.z, s.h);
      if (!mine) return;
      hurtTo(mine, d.hp);
      mine.owner = NET.me.id; mine.type = 'parked';
      mine.ctl = true; offRoad = false;
      P.pos.x = s.x + Math.cos(s.h) * 2.5; P.pos.z = s.z - Math.sin(s.h) * 2.5;
      /* park it right away: others see it even before you get in */
      var car = mine;
      rpc('report_pos', { p_token: NET.token, p_x: P.pos.x, p_y: P.pos.y, p_z: P.pos.z, p_speed: 0, p_vehicle_id: null })
        .then(function () { return rpc('park_vehicle', { p_vehicle_id: car.srv.id, p_x: car.pos.x, p_y: car.pos.y, p_z: car.pos.z, p_h: car.h, p_locked: autoLock }); })
        .then(function () { car.ctl = false; car.locked = false; }).catch(fail);
      box.style.display = 'none';
    }).catch(fail);
  }

  /* register the car you are using */
  var registering = false;
  window.__register = function (c) {
    if (registering || c.srv && !c.stolen) return; registering = true;
    var p = c.stolen ? rpc('register_stolen_vehicle', { p_vehicle_id: c.srv.id }) : rpc('register_npc_vehicle', { p_model: c.model.id, p_color: c.paintHex });
    p.then(function (d) {
      money(d.money); c.stolen = false; dress(c, d.vehicle); c.ctl = true; mine = c; G.toast('ماشین ثبت شد', 3);
      return rpc('spawn_vehicle', { p_vehicle_id: d.vehicle.id });
    }).catch(fail).then(function () { registering = false; });
  };
  /* upgrades of a registered car are charged and saved by the server */
  window.__up = function (c, kind, value) {
    if (!c.srv || c.stolen || !/^(paint|tint|eng|turbo|tire|nos)$/.test(kind)) return false;
    rpc('buy_upgrade', { p_vehicle_id: c.srv.id, p_kind: kind, p_value: Number(value) || 0 })
      .then(function (d) { money(d.money); dress(c, d.vehicle); G.sfxCash(); G.toast('انجام شد', 2); }).catch(fail);
    return true;
  };

  /* getting in: locks, theft, taking back your own parked car */
  var passing = false;
  function isMine(c) { return !!c.srv && !c.stolen && (!c.owner || c.owner === NET.me.id); }
  window.__mine = isMine; /* your own car never needs its window broken */
  window.__enter = function (c) {
    if (c.ghost) { window.__take(c); return false; }
    if (passing || !c.srv || c.ctl || c.stolen) return false;
    var own = isMine(c), P = G.player;
    if (P.mode === 'anim') { P.mode = 'foot'; P.anim = null; } /* coming from the break-window animation */
    var first = own ? rpc('spawn_vehicle', { p_vehicle_id: c.srv.id })
      : (c.slock ? rpc('break_lock', { p_vehicle_id: c.srv.id }).catch(function (e) { if (e.message !== 'not_available') throw e; }) : Promise.resolve())
        .then(function () { c.slock = false; return rpc('report_theft', { p_vehicle_id: c.srv.id }); });
    first.then(function () {
      c.ctl = true; c.locked = false;
      if (own) mine = c; else { c.stolen = true; delete parkedCars[c.srv.id]; }
      if (P.mode !== 'foot') return;
      passing = true; G.startEnter(c); passing = false;
    }).catch(fail);
    return true;
  };
  window.__glass = function (c) {
    if (c.srv && c.locked && c.owner !== NET.me.id) rpc('break_lock', { p_vehicle_id: c.srv.id }).then(function () { c.locked = c.slock = false; G.toast('قفل شکست', 2); }).catch(fail);
  };

  /* parked cars of other online players */
  function refresh() {
    rpc('get_parked').then(function (list) {
      var seen = {};
      list.forEach(function (v) {
        if (v.owner === NET.me.id) return;
        seen[v.id] = 1;
        var c = parkedCars[v.id] || (parkedCars[v.id] = build(v, v.x, v.z, v.h));
        if (c) { hurtTo(c, v.hp); c.owner = v.owner; c.locked = c.slock = v.locked; }
      });
      Object.keys(parkedCars).forEach(function (id) { if (!seen[id]) { gone(parkedCars[id]); delete parkedCars[id]; } });
    }).catch(function () {});
  }
  NET.sb.realtime.setAuth().then(function () {
    NET.sb.channel('user:' + NET.me.id, { config: { private: true } })
      .on('broadcast', { event: 'stolen' }, function (m) { G.toast('ماشینت دزدیده شد!', 5); var c = find(m.payload.vehicle_id); if (c) { c.ctl = false; gone(c); } })
      .on('broadcast', { event: 'vehicle_lost' }, function () { G.toast('ماشین دزدیده‌شده به نام دیگری ثبت شد', 5); })
      .on('broadcast', { event: 'vehicle_reclaimed' }, function (m) { var c = find(m.payload.vehicle_id); if (c) { c.srv = null; c.stolen = c.ctl = false; } })
      .subscribe();
  });

  NET.sb.realtime.setAuth().then(function () {
    var soon = function () { setTimeout(refresh, 300); };
    var w = NET.sb.getChannels().find(function (x) { return x.topic === 'realtime:world'; });
    if (!w) NET.sb.channel('world', { config: { private: true } }).on('broadcast', { event: 'parked' }, soon).on('broadcast', { event: 'unlocked' }, soon).on('broadcast', { event: 'destroyed' }, soon).subscribe();
  });

  /* position reports, parking on exit, wrecks */
  setInterval(function () {
    var P = G.player, c = P.mode === 'car' ? P.car : null;
    if (prev && !c && P.mode === 'foot') {
      var o = prev; prev = null;
      if (o.srv && o.ctl && !o.stolen && !o.dead) rpc('report_pos', { p_token: NET.token, p_x: P.pos.x, p_y: P.pos.y, p_z: P.pos.z, p_speed: 0, p_vehicle_id: o.srv.id })
        .then(function () { return rpc('park_vehicle', { p_vehicle_id: o.srv.id, p_x: o.pos.x, p_y: o.pos.y, p_z: o.pos.z, p_h: o.h, p_locked: autoLock }); })
        .then(function () { o.ctl = false; o.locked = false; o.owner = NET.me.id; }).catch(fail);
    }
    if (c) prev = c;
    if (c && c.dead && c.srv && c.ctl) { c.ctl = false; var id = c.srv.id; rpc('set_vehicle_hp', { p_vehicle_id: id, p_hp: 0 }).then(function () { return rpc('destroy_vehicle', { p_vehicle_id: id }); }).catch(function () {}); }
  }, 500);
  setInterval(function () {
    var P = G.player, c = P.mode === 'car' ? P.car : null;
    if (P.mode !== 'foot' && !c) { if (P.mode !== 'anim') offRoad = true; return; }
    if (c && !(c.srv && c.ctl)) { offRoad = true; return; } /* unregistered cars are not reported */
    var ready = offRoad ? (c ? Promise.resolve() : rpc('spawn_on_foot')) : Promise.resolve();
    offRoad = false;
    var p = c ? c.pos : P.pos;
    ready.then(function () {
      return rpc('report_pos', { p_token: NET.token, p_x: p.x, p_y: p.y, p_z: p.z, p_speed: c ? Math.min(999, Math.hypot(c.vx, c.vz)) : 0, p_vehicle_id: c ? c.srv.id : null });
    }).then(function (r) { if (r && r.ok === false) location.reload(); }).catch(function () {});
  }, 2000);
  setInterval(refresh, 8000); refresh();
  rpc('reset_my_damage').then(starter).catch(fail).then(open);
})();
