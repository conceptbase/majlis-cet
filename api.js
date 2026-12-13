/* Penghubung ke Google Apps Script (data disimpan dalam Google Sheet).
   Dipanggil tanpa log masuk Google, jadi tidak terjejas walaupun telefon ada banyak akaun Google. */
var API_URL = 'https://script.google.com/macros/s/AKfycbxtmzpgYFgq1GaAjj94KQCyPRlQ2LKqVNf1lay6qQJwvzzLyLgQ0cWG9M1BiMqPFaDVYA/exec';
function panggilApi(fn, args) {
  return fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ fn: fn, args: args || [] }),
    redirect: 'follow'
  }).then(function (r) { return r.json(); })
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
