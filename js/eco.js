/* Economy: money and ammo live on the server. */
(function () {
  'use strict';
  var G = window.__mp; if (!G || !NET.me) return;
  var res = (NET.me.ammo || [0, 0]).slice(), busy = false;
  var ERR = { too_soon: 'خیلی زود! کمی صبر کن', income_cap: 'به سقف درآمد این ساعت رسیدی', shop_locked: 'این مغازه تازه زده شده (۳۰ دقیقه)', insufficient_funds: 'پول کافی نداری' };
  function fail(e) { G.toast(ERR[e.message] || 'ارتباط با سرور برقرار نشد', 3); }
  function rpc(f, a) { return NET.sb.rpc(f, a).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function money(v) { NET.me.money = Number(v); G.setMoney(0); }

  var pending = 0;
  window.__pay = function (x) {
    NET.me.money = Math.max(0, Number(NET.me.money) - x); pending++;
    rpc('spend_money', { p_amount: Math.min(5000, Math.round(x)) }).then(function (v) { if (--pending === 0) money(v); }).catch(function (e) { pending--; fail(e); });
  };
  window.__claim = function (kind) { rpc('claim_income', { p_kind: kind }).then(function (d) { money(d && d.money !== undefined ? d.money : d); G.sfxCash(); }).catch(fail); };
  window.__rob = function (s) {
    rpc('rob_shop', { p_idx: G.shops.indexOf(s) }).then(function (d) {
      money(d.money); G.sfxCash(); G.toast('دزدی موفق! +$' + d.amount, 4); s.cool = (d.until_ms - Date.now()) / 1000;
    }).catch(fail);
  };
  function locks() {
    rpc('get_shop_locks').then(function (l) { l.forEach(function (x) { var s = G.shops[x.idx]; if (s) s.cool = Math.max(0, (x.until_ms - Date.now()) / 1000); }); }).catch(function () {});
  }
  window.__reload = function (w, mag) {
    var P = G.player; if (busy || w < 0) return;
    var need = mag - P.ammo[w]; if (need < 1) return;
    busy = true;
    rpc('take_ammo', { p_weapon: w, p_n: need }).then(function (d) {
      P.ammo[w] += d.granted; res = d.ammo; if (!d.granted) G.toast('مهمات نداری، از مغازه بخر', 3); G.syncWeapon();
    }).catch(fail).then(function () { busy = false; });
  };

  var bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;top:45%;left:12px;z-index:50;display:none;flex-direction:column;gap:6px;direction:rtl';
  [['تپانچه ۱۵تا — $350', 0], ['مسلسل ۳۵تا — $800', 1]].forEach(function (x) {
    var b = document.createElement('button'); b.textContent = 'خرید تیر ' + x[0];
    b.style.cssText = 'font:600 13px Tahoma,sans-serif;padding:10px;border-radius:10px;border:0;background:#000b;color:#fff';
    b.onclick = function () {
      b.disabled = true;
      rpc('buy_ammo', { p_weapon: x[1], p_packs: 1 }).then(function (d) { res = d.ammo; money(d.money); G.sfxCash(); G.toast('ذخیره: ' + res[0] + ' / ' + res[1], 3); })
        .catch(fail).then(function () { b.disabled = false; });
    };
    bar.appendChild(b);
  });
  document.body.appendChild(bar);

  var tried = '';
  setInterval(function () {
    var P = G.player, w = P.weapon;
    var near = P.mode === 'foot' && G.shops.some(function (s) { return Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 9; });
    bar.style.display = near ? 'flex' : 'none';
    /* empty gun + reserve on the server: start a reload */
    var key = w + ':' + res[w];
    if (w >= 0 && P.ammo[w] <= 0 && P.reload <= 0 && !busy && res[w] > 0 && key !== tried) { tried = key; P.reload = 1.3; }
    if (w >= 0 && P.ammo[w] > 0) tried = '';
  }, 400);
  setInterval(locks, 20000); locks();
})();
