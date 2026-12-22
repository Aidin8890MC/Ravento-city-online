/* Online bootstrap: login, single session, server profile; then loads the game. */
(function () {
  'use strict';
  var URL_ = 'https://xktclguufymjkkanmglm.supabase.co';
  var KEY = 'sb_publishable_YUGhwSExjchH6xdp212zFg_IDDGY0hZ';
  var sb = window.supabase.createClient(URL_, KEY);
  var TK = 'rc_online_session';
  var NET = window.NET = { sb: sb, me: null, token: null };
  var ERR = { invalid_username: 'نام کاربری: ۳ تا ۱۶ حرف انگلیسی یا عدد', invalid_password: 'رمز: حداقل ۶ نویسه', taken_or_failed: 'این نام گرفته شده یا ساخت حساب ناموفق بود', rate_limited: 'تلاش زیاد؛ یک ساعت دیگر', already_online: 'این حساب هم‌اکنون در جای دیگری آنلاین است', banned: 'حساب مسدود است', 'Invalid login credentials': 'نام یا رمز اشتباه است' };

  var box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#0b1118;color:#fff;display:flex;align-items:center;justify-content:center;direction:rtl;font:600 16px Vazirmatn,Tahoma,sans-serif';
  box.innerHTML = '<form style="display:flex;flex-direction:column;gap:10px;width:min(80vw,300px)"><div>Ravento City آنلاین</div>' +
    '<input id="ru" placeholder="نام کاربری" maxlength="16" autocapitalize="off" autocomplete="username">' +
    '<input id="rp" type="password" placeholder="رمز" maxlength="72" autocomplete="current-password">' +
    '<button id="rl" type="submit">ورود</button><button id="rs" type="button">ساخت حساب</button><div id="rm" role="status"></div></form>';
  [].forEach.call(box.querySelectorAll('input,button'), function (e) { e.style.cssText = 'font:inherit;padding:10px;border-radius:8px;border:0'; });
  document.body.appendChild(box);
  var pre = document.getElementById('pre'); if (pre) pre.remove();
  var $ = function (id) { return box.querySelector('#' + id); };
  var msg = function (t) { $('rm').textContent = ERR[t] || t; };
  var busy = function (b) { $('rl').disabled = $('rs').disabled = b; };

  function rpc(name, args) { return sb.rpc(name, args).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  NET.rpc = rpc;

  function start() {
    var old = null; try { old = localStorage.getItem(TK); } catch (e) {}
    return rpc('claim_session', { p_resume: old }).then(function (t) {
      NET.token = t; try { localStorage.setItem(TK, t); } catch (e) {}
      return rpc('get_me');
    }).then(function (me) {
      NET.me = me; msg('در حال آماده‌سازی…');
      setInterval(function () {
        rpc('touch_session', { p_token: NET.token }).then(function (ok) { if (!ok) location.reload(); }).catch(function () {});
      }, 15000);
      (function load(n) {
        var s = document.createElement('script'); s.src = 'js/loader.js?v=2';
        s.onload = function () { box.remove(); };
        s.onerror = function () { s.remove(); if (n < 5) setTimeout(function () { load(n + 1); }, 1500); else msg('بارگذاری نشد؛ صفحه را تازه کن'); };
        document.body.appendChild(s);
      })(1);
    });
  }

  NET.saveSettings = (function () {
    var last = '', timer;
    return function (set) {
      var j = JSON.stringify(set); if (j === last) return; last = j;
      clearTimeout(timer); timer = setTimeout(function () { rpc('save_settings', { p_settings: set }).catch(function () { last = ''; }); }, 800);
    };
  })();

  function login() {
    var u = $('ru').value.trim(), p = $('rp').value;
    if (!/^[A-Za-z0-9]{3,16}$/.test(u)) return Promise.reject({ message: 'invalid_username' });
    return sb.auth.signInWithPassword({ email: u.toLowerCase() + '@game.local', password: p })
      .then(function (r) { if (r.error) throw r.error; return start(); });
  }
  function run(f) { busy(true); msg('…'); f().catch(function (e) { msg(e.message || 'خطا'); }).then(function () { busy(false); }); }

  box.querySelector('form').onsubmit = function (e) { e.preventDefault(); run(login); };
  $('rs').onclick = function () {
    run(function () {
      return fetch(URL_ + '/functions/v1/signup', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify({ username: $('ru').value.trim(), password: $('rp').value }) })
        .then(function (r) { return r.json(); }).then(function (d) { if (d.error) throw { message: d.error }; return login(); });
    });
  };
  sb.auth.getSession().then(function (r) { if (r.data.session) run(start); });
})();
