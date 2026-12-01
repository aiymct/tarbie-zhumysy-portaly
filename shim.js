/* Открытый режим: подключает Firebase Firestore вместо claude.ai db.
   1) Вставьте конфиг Firebase (CFG). 2) Задайте ADMIN_HASH (см. инструкцию). */
(function () {
  var CFG = {
    apiKey: "AIzaSyAHVVXP60wTrCgV74mnaih1HQwnIi4MKZ8",
    authDomain: "tarbie-zhumysy-portaly.firebaseapp.com",
    projectId: "tarbie-zhumysy-portaly",
    storageBucket: "tarbie-zhumysy-portaly.firebasestorage.app",
    messagingSenderId: "943023774404",
    appId: "1:943023774404:web:f486a5068f10c906684791"
  };
  var ADMIN_HASH = "2fa5da6868da7f53c4cb3ad6e8d6ace7cfb13c00de3fcc56fcea39e0d9b3d8cf"; // SHA-256 пароля администратора/мұғалім (hex)

  // --- sync SHA-256 ---
  function sha256(s) {
    var u = unescape(encodeURIComponent(s)), l = u.length, w = [], i, j;
    var tot = (((l + 8) >> 6) + 1) * 16; for (i = 0; i < tot; i++) w[i] = 0;
    for (i = 0; i < l; i++) w[i >> 2] |= u.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
    w[(((l + 8) >> 6) + 1) * 16 - 1] = l * 8;
    var K = [], H = [], p = 2, n = 0;
    function f(x) { return ((x - (x | 0)) * 4294967296) | 0; }
    while (n < 64) { var ok = true; for (j = 2; j * j <= p; j++) if (p % j === 0) { ok = false; break; }
      if (ok) { if (n < 8) H[n] = f(Math.pow(p, .5)); K[n] = f(Math.pow(p, 1 / 3)); n++; } p++; }
    function R(x, c) { return (x >>> c) | (x << (32 - c)); }
    for (var o = 0; o < w.length; o += 16) {
      var W = w.slice(o, o + 16), a = H.slice(0);
      for (i = 16; i < 64; i++) {
        var s0 = R(W[i - 15], 7) ^ R(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        var s1 = R(W[i - 2], 17) ^ R(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      for (i = 0; i < 64; i++) {
        var S1 = R(a[4], 6) ^ R(a[4], 11) ^ R(a[4], 25), ch = (a[4] & a[5]) ^ (~a[4] & a[6]);
        var t1 = (a[7] + S1 + ch + K[i] + W[i]) | 0;
        var S0 = R(a[0], 2) ^ R(a[0], 13) ^ R(a[0], 22), mj = (a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]);
        var t2 = (S0 + mj) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    return H.map(function (x) { return ("00000000" + (x >>> 0).toString(16)).slice(-8); }).join("");
  }

  var hsh = location.hash.slice(1), isAdmin = false;
  try { isAdmin = sessionStorage.getItem("adm") === "1"; } catch (e) {}

  if (hsh === "makehash") { // получить хэш пароля
    var pw = prompt("Жаңа әкімші құпия сөзін енгізіңіз:");
    if (pw) prompt("Осы хэшті shim.js ішіндегі ADMIN_HASH-қа қойыңыз:", sha256(pw));
    history.replaceState(null, "", location.pathname + location.search);
  } else if ((hsh === "admin" || hsh === "teacher") && !isAdmin) {
    var p = prompt("Құпия сөз (әкімші / мұғалім):");
    if (ADMIN_HASH && p !== null && sha256(p) === ADMIN_HASH) {
      isAdmin = true; try { sessionStorage.setItem("adm", "1"); } catch (e) {}
    } else {
      history.replaceState(null, "", location.pathname + location.search);
      if (p !== null) alert("Қате құпия сөз");
    }
  }

  var uid = "";
  try { uid = localStorage.getItem("uid") || ""; if (!uid) { uid = "u" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("uid", uid); } } catch (e) { uid = "u" + Date.now(); }
  var myId = isAdmin ? "owner" : uid;

  var db = null;
  try {
    firebase.initializeApp(CFG);
    db = firebase.firestore();
    db.settings({ experimentalAutoDetectLongPolling: true, merge: true });
  } catch (e) { console.error("Firebase қосылмады", e); }

  var user = {
    isOwner: async function () { return isAdmin; },
    canEdit: async function () { return isAdmin; },
    can: async function () { return true; },
    id: async function () { return myId; },
    me: async function () { return { id: myId, isOwner: isAdmin, canEdit: isAdmin }; },
    profiles: async function () { return {}; }
  };

  var downloads = {
    save: async function (o) {
      var d = o.data, fn = o.filename || "file";
      if (typeof d === "string" && /\.csv$/i.test(fn)) d = "\uFEFF" + d;
      var b = d instanceof Blob ? d : new Blob([d], { type: /\.csv$/i.test(fn) ? "text/csv;charset=utf-8" : "application/octet-stream" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = fn;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
  };

  var caps = { db: db, user: user, downloads: downloads }; // sample, assets: жоқ
  window.claude = { use: function (n) { return Promise.resolve(caps[n] || null); } };
})();
