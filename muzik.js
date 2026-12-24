/* Muzik kad jemputan: lagu rawak dari folder Drive, satu demi satu, tidak bertindih.
   Supaya cepat berbunyi, 25 saat pertama (fail kecil) dimainkan dahulu. Lagu penuh dimuat di belakang dan disambung pada saat yang sama.
   Bunyi hanya boleh bermula selepas pengguna menyentuh skrin (peraturan browser). */
window.Music = (function () {
  var ctx, gain, SEDIA = null, KINI = null, bil = 1, want = false, jeda = false, muat = false, cuba = 0, dah = [], keadaan = 'diam', M, NAIK = 4, TURUN = 4;
  try { dah = JSON.parse(localStorage.getItem('laguDah') || '[]'); } catch (e) {}
  function lapor(k) { keadaan = k; if (M.papar) M.papar(k); }
  function audio() { if (ctx) return true; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC(); gain = ctx.createGain(); gain.gain.value = .8; gain.connect(ctx.destination); return true; }
  function nyah(b64) { return new Promise(function (ok, no) { var b = atob(b64), n = b.length, u = new Uint8Array(n); while (n--) u[n] = b.charCodeAt(n); if (!audio()) return no(new Error('tiada audio')); ctx.decodeAudioData(u.buffer, ok, no); }); }
  function ambil() {                                   // sediakan satu lagu seterusnya
    if (muat || SEDIA) return; muat = true;
    var L = { intro: null, penuh: null };
    panggilApi('getLaguKad', [dah, true]).then(function (r) {
      if (!r) throw new Error('tiada'); bil = r.bil; if (r.habis) dah = [];
      dah.push(r.id); try { localStorage.setItem('laguDah', JSON.stringify(dah.slice(-200))); } catch (e) {}
      if (r.data) return nyah(r.data).then(function (b) { L.penuh = b; siap(L); });
      var p = panggilApi('getLaguPenuh', [r.id]);      // dimuat serentak dengan intro
      return nyah(r.intro).then(function (b) { L.intro = b; siap(L); }, function () {}).then(function () { return p; }).then(nyah).then(function (b) { L.penuh = b; if (KINI && KINI.lagu === L) sambung(); else siap(L); });
    }).catch(function () { if (L.intro || L.penuh) { muat = false; return; } return panggilApi('getLagu', []).then(function (d) { if (!d) throw new Error('tiada'); return nyah(d); }).then(function (b) { L.penuh = b; siap(L); }); })
      .catch(function () { muat = false; if (++cuba < 4) setTimeout(ambil, 2000 * cuba); else if (!KINI) lapor('tiada'); });
  }
  function siap(L) { muat = false; cuba = 0; if (L.main) return; SEDIA = L; if (want && !KINI) main(); }
  function pasang(L, b, dari, naik) {                  // mainkan penimbal b mulai saat 'dari', suara naik beransur-ansur
    var s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, penuh = b === L.penuh, tamat = t + b.duration - dari;
    s.buffer = b; s.connect(g); g.connect(gain); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + naik);
    if (penuh && bil < 2) s.loop = true; else { var turun = penuh ? TURUN : 1.5; if (tamat - turun > t + naik) { g.gain.setValueAtTime(1, tamat - turun); g.gain.linearRampToValueAtTime(0, tamat); } }
    var K = { lagu: L, src: s, g: g, mula: t - dari, tamat: s.loop ? Infinity : tamat, penuh: penuh };
    s.onended = function () { s.disconnect(); g.disconnect(); if (KINI !== K) return; if (penuh || !muat && !L.penuh) { KINI = null; if (SEDIA) main(); else ambil(); } else K.habis = true; };
    s.start(0, dari); KINI = K; return K;
  }
  function main() { if (KINI || !SEDIA) return; var L = SEDIA; SEDIA = null; L.main = true; pasang(L, L.penuh || L.intro, 0, NAIK); if (!jeda) lapor('main'); }
  function sambung() {                                 // tukar daripada intro kepada lagu penuh pada saat yang sama
    muat = false; var K = KINI, L = K.lagu; if (K.penuh || !L.penuh) return; var t = ctx.currentTime, dari = Math.min(t - K.mula, L.intro.duration - .1), lama = K;
    pasang(L, L.penuh, Math.min(dari, L.penuh.duration - 1), K.habis || dari > L.intro.duration - 2 ? 2 : .25);
    if (!lama.habis) { try { lama.g.gain.cancelScheduledValues(t); lama.g.gain.setValueAtTime(Math.min(1, dari / NAIK), t); lama.g.gain.linearRampToValueAtTime(0, t + .25); lama.src.stop(t + .3); } catch (e) {} }
  }
  setInterval(function () { if (KINI && KINI.penuh && ctx.state === 'running' && ctx.currentTime > KINI.tamat - 40) ambil(); }, 5000);
  document.addEventListener('visibilitychange', function () { if (!ctx || jeda || !want) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  return M = {
    papar: null, load: ambil,
    kini: function () { lapor(keadaan); },
    jeda: function () { return jeda; },
    boleh: function () { try { return audio() && ctx.state === 'running'; } catch (e) { return false; } },
    start: function () { if (jeda || !audio()) return; want = true; if (ctx.state !== 'running') ctx.resume(); main(); },
    toggle: function () {
      if (!ctx || !want) { jeda = false; return M.start(); }
      var t = ctx.currentTime; gain.gain.cancelScheduledValues(t); jeda = !jeda;
      if (jeda) { gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + .8); setTimeout(function () { if (jeda) ctx.suspend(); }, 850); lapor('jeda'); }
      else { ctx.resume(); gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.8, t + 2); if (KINI) lapor('main'); }
    }
  };
})();
