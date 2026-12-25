/* Penghubung ke Google Apps Script (data disimpan dalam Google Sheet).
   Dipanggil tanpa log masuk Google, jadi tidak terjejas walaupun telefon ada banyak akaun Google. */
var API_URL = 'https://script.google.com/macros/s/AKfycbxtmzpgYFgq1GaAjj94KQCyPRlQ2LKqVNf1lay6qQJwvzzLyLgQ0cWG9M1BiMqPFaDVYA/exec';
/* Jalur emas di atas halaman bila pelayan lambat menjawab (bukan untuk semakan latar) */
var PERNAH = false, MUAT = 0, SENYAP = /^(dataPentas|getLagu|getLaguKad|getLaguPenuh|getLaguSkrin|senaraiLaguSkrin|dataKad|cariEpas|statusMalam|gambarTetamu|baruMalam|senaraiLagu|kemasLagu|hantarMalam|padamGambar|aturCara|dataTanya|tanyaAI)$/;
function jalurMuat(d) {
  MUAT = Math.max(0, MUAT + d);
  var j = document.getElementById('jalurMuat');
  if (!j && MUAT && document.body) {
    j = document.createElement('div'); j.id = 'jalurMuat'; j.innerHTML = '<style>#jalurMuat{position:fixed;left:0;right:0;top:0;height:4px;z-index:99;overflow:hidden;background:rgba(201,162,74,.25);opacity:0;transition:opacity .3s;pointer-events:none}#jalurMuat.on{opacity:1}#jalurMuat i{position:absolute;inset:0;width:45%;border-radius:4px;background:linear-gradient(90deg,transparent,#c9a24a,#fff1c4,#c9a24a,transparent);animation:jlr 1.1s ease-in-out infinite}@keyframes jlr{from{transform:translateX(-100%)}to{transform:translateX(225%)}}</style><i></i>';
    document.body.appendChild(j);
  }
  if (j) setTimeout(function () { j.classList.toggle('on', MUAT > 0); }, d > 0 ? 200 : 0);
}
function panggilApi(fn, args) {
  if (SENYAP.test(fn) || (fn === 'senaraiTetamuAjk' && PERNAH)) return hantarApi(fn, args);
  if (fn === 'senaraiTetamuAjk') PERNAH = true;
  jalurMuat(1);
  return hantarApi(fn, args).then(function (r) { jalurMuat(-1); return r; }, function (e) { jalurMuat(-1); throw e; });
}
/* Bila ramai menghantar serentak, cuba semula sendiri dengan jarak masa rawak.
   Selamat diulang: bacaan, vote dan RSVP (jawapan baharu menggantikan yang lama). Gambar dan wishes diulang hanya jika pelayan pasti belum menyimpannya. */
var BACA = /^(dataKad|cariEpas|statusMalam|getLagu|getLaguKad|getLaguPenuh|hantarPelajar|hantarRespons)$/;
function hantarApi(fn, args, n) {
  n = n || 0;
  return satuApi(fn, args).catch(function (e) {
    var sibuk = /^Server busy/.test(e.message) || e.penuh, ulang = BACA.test(fn) || (fn === 'hantarMalam' && args[0] && args[0].undian);
    if (n >= 4 || fn === 'cabut' || !(sibuk || (ulang && e.rangkaian && navigator.onLine !== false))) throw e;
    return new Promise(function (ok) { setTimeout(ok, 700 * Math.pow(1.8, n) + Math.random() * 1500); }).then(function () { return hantarApi(fn, args, n + 1); });
  });
}
function satuApi(fn, args) {
  return fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ fn: fn, args: args || [] }),
    redirect: 'follow'
  }).catch(function (e) { e.rangkaian = true; throw e; })
    .then(function (r) { return r.text(); }).then(function (t) {
      try { return JSON.parse(t); } catch (x) { var e = new Error('Server busy. Cuba lagi sebentar.'); e.penuh = /simultaneous|too many|serentak/i.test(t); e.rangkaian = true; throw e; } })
    .then(function (j) { if (!j.ok) throw new Error(j.e || 'Ralat pelayan'); return j.r; });
}
/* Antara muka sama seperti google.script.run supaya halaman tidak perlu ditulis semula */
window.google = { script: { get run() {
  var ok = null, gagal = null, o;
  o = new Proxy({}, { get: function (t, p) {
    if (p === 'withSuccessHandler') return function (f) { ok = f; return o; };
    if (p === 'withFailureHandler') return function (f) { gagal = f; return o; };
    return function () {
      panggilApi(p, Array.prototype.slice.call(arguments)).then(
        function (r) { if (ok) ok(r); },
        function (e) { if (gagal) gagal(e); else console.error(e); });
    };
  } });
  return o;
} } };
