/* Muzik kad jemputan: lagu rawak dari folder Drive, satu demi satu, tidak bertindih.
   Dikongsi oleh epas.html dan index.html. Bunyi hanya boleh bermula selepas pengguna menyentuh skrin. */
window.Music = (function () {
  var ctx, gain, buf = null, mentah = null, bil = 1, want = false, on = false, jeda = false, muat = false, mula = 0, tamat = 0, cuba = 0, dah = [], keadaan = 'diam', M;
  try { dah = JSON.parse(localStorage.getItem('laguDah') || '[]'); } catch (e) {}
  function lapor(k) { keadaan = k; if (M.papar) M.papar(k); }
  function bait(b64) { var b = atob(b64), n = b.length, u = new Uint8Array(n); while (n--) u[n] = b.charCodeAt(n); return u.buffer; }
  function ambil() {                       // muat satu lagu seterusnya
    if (muat || mentah || buf) return; muat = true;
    var siap = function (b64, id) { mentah = bait(b64); muat = false; cuba = 0; if (id) { dah.push(id); try { localStorage.setItem('laguDah', JSON.stringify(dah.slice(-200))); } catch (e) {} } nyah(); };
    panggilApi('getLaguKad', [dah]).then(function (r) { if (!r || !r.data) throw new Error('tiada'); bil = r.bil; if (r.habis) dah = []; siap(r.data, r.id); })
      .catch(function () { return panggilApi('getLagu', []).then(function (d) { if (!d) throw new Error('tiada'); if (!on) bil = 1; siap(d); }); })
      .catch(function () { muat = false; if (++cuba < 4) setTimeout(ambil, 2500 * cuba); else if (!on) lapor('tiada'); });
  }
  function nyah() {
    if (!ctx || !mentah || buf) return; var m = mentah; mentah = null;
    ctx.decodeAudioData(m, function (b) { buf = b; if (want && !on) main(); }, function () { if (++cuba < 4) ambil(); });
  }
  function main() {
    if (!buf || on) return;
    var src = ctx.createBufferSource(), t = ctx.currentTime, g = ctx.createGain(), b = buf; buf = null; on = true;
    src.buffer = b; src.loop = bil < 2; src.connect(g); g.connect(gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.5);
    if (!src.loop && b.duration > 10) { g.gain.setValueAtTime(1, t + b.duration - 3); g.gain.linearRampToValueAtTime(0, t + b.duration); }
    mula = t; tamat = src.loop ? Infinity : b.duration;
    src.onended = function () { src.disconnect(); g.disconnect(); on = false; if (buf) main(); else { nyah(); ambil(); } };   // lagu baharu hanya selepas lagu lama tamat
    src.start(); if (!jeda) lapor('main');
  }
  function sedia() { if (ctx) return true; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC(); gain = ctx.createGain(); gain.gain.value = .8; gain.connect(ctx.destination); return true; }
  setInterval(function () { if (on && ctx.state === 'running' && ctx.currentTime - mula > tamat - 45) ambil(); }, 5000);
  document.addEventListener('visibilitychange', function () { if (!ctx || jeda || !want) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  return M = {
    papar: null,
    load: ambil,
    kini: function () { lapor(keadaan); },
    jeda: function () { return jeda; },
    boleh: function () { try { return sedia() && ctx.state === 'running'; } catch (e) { return false; } },
    start: function () { if (jeda || !sedia()) return; want = true; if (ctx.state !== 'running') ctx.resume(); nyah(); if (buf && !on) main(); },
    toggle: function () {
      if (!ctx || !want) { jeda = false; return M.start(); }
      var t = ctx.currentTime; gain.gain.cancelScheduledValues(t); jeda = !jeda;
      if (jeda) { gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + .4); setTimeout(function () { if (jeda) ctx.suspend(); }, 420); lapor('jeda'); }
      else { ctx.resume(); gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.8, t + 1); if (on) lapor('main'); }
    }
  };
})();
