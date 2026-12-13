/**
 * MizanAuth - shared client-side authentication & account management.
 * Storage: localStorage (mizan_users, mizan_auth_session).
 * Passwords are hashed with PBKDF2 (Web Crypto) + per-user salt. A pure-JS
 * SHA-256 fallback is used when SubtleCrypto is unavailable (e.g. file://).
 */
(function (global) {
  "use strict";

  var USERS_KEY = "mizan_users";
  var SESSION_KEY = "mizan_auth_session";
  var LEGACY_TOKEN_KEY = "mizan_auth_token";
  var LEGACY_USER_KEY = "mizan_auth_user";
  var SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
  var SESSION_SHORT_MS = 1000 * 60 * 60 * 8; // 8 hours

  /* ------------------------- storage helpers ------------------------- */
  function safeParse(raw, fallback) {
    try { return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function loadUsers() {
    var list = safeParse(localStorage.getItem(USERS_KEY), []);
    return Array.isArray(list) ? list : [];
  }
  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }
  function uid() {
    return "usr_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
  }
  function nowISO() { return new Date().toISOString(); }
  function normalizeEmail(email) { return String(email || "").trim().toLowerCase(); }
  function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim()); }

  /* ------------------------- crypto helpers ------------------------- */
  function toHex(buf) {
    var bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
    return Array.prototype.map.call(bytes, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function fromUtf8(str) {
    if (global.TextEncoder) return new TextEncoder().encode(str);
    // minimal utf-8 fallback
    var utf8 = unescape(encodeURIComponent(str));
    var arr = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
    return arr;
  }
  function randomHex(bytes) {
    var arr = new Uint8Array(bytes);
    if (global.crypto && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (var i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return toHex(arr);
  }

  // Minimal pure-JS SHA-256 (fallback for non-secure contexts)
  function sha256Fallback(bytes) {
    function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var l = bytes.length * 8;
    var withOne = bytes.length + 1;
    var k = (withOne % 64 <= 56) ? (56 - (withOne % 64)) : (56 + 64 - (withOne % 64));
    var total = withOne + k + 8;
    var m = new Uint8Array(total);
    m.set(bytes, 0);
    m[bytes.length] = 0x80;
    // length in bits as 64-bit big endian
    var hi = Math.floor(l / 0x100000000);
    var lo = l >>> 0;
    m[total - 8] = (hi >>> 24) & 255; m[total - 7] = (hi >>> 16) & 255; m[total - 6] = (hi >>> 8) & 255; m[total - 5] = hi & 255;
    m[total - 4] = (lo >>> 24) & 255; m[total - 3] = (lo >>> 16) & 255; m[total - 2] = (lo >>> 8) & 255; m[total - 1] = lo & 255;
    var w = new Array(64);
    for (var i = 0; i < total; i += 64) {
      for (var j = 0; j < 16; j++) {
        var off = i + j * 4;
        w[j] = ((m[off] << 24) | (m[off+1] << 16) | (m[off+2] << 8) | m[off+3]) >>> 0;
      }
      for (var j2 = 16; j2 < 64; j2++) {
        var s0 = (rotr(7,w[j2-15]) ^ rotr(18,w[j2-15]) ^ (w[j2-15] >>> 3)) >>> 0;
        var s1 = (rotr(17,w[j2-2]) ^ rotr(19,w[j2-2]) ^ (w[j2-2] >>> 10)) >>> 0;
        w[j2] = (w[j2-16] + s0 + w[j2-7] + s1) >>> 0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (var j3 = 0; j3 < 64; j3++) {
        var S1 = (rotr(6,e) ^ rotr(11,e) ^ rotr(25,e)) >>> 0;
        var ch = ((e & f) ^ ((~e) & g)) >>> 0;
        var temp1 = (h + S1 + ch + K[j3] + w[j3]) >>> 0;
        var S0 = (rotr(2,a) ^ rotr(13,a) ^ rotr(22,a)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var temp2 = (S0 + maj) >>> 0;
        h=g; g=f; f=e; e=(d+temp1)>>>0; d=c; c=b; b=a; a=(temp1+temp2)>>>0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    var out = new Uint8Array(32);
    for (var t = 0; t < 8; t++) {
      out[t*4] = (H[t] >>> 24) & 255; out[t*4+1] = (H[t] >>> 16) & 255; out[t*4+2] = (H[t] >>> 8) & 255; out[t*4+3] = H[t] & 255;
    }
    return out;
  }

  function pbkdf2Fallback(password, saltHex, iterations) {
    // HMAC-SHA256 based PBKDF2 (single block, dkLen=32) - pure JS fallback
    var pass = fromUtf8(password);
    var salt = fromUtf8(saltHex);
    function hmac(key, msg) {
      var blockSize = 64;
      var k = key;
      if (k.length > blockSize) k = sha256Fallback(k);
      if (k.length < blockSize) { var nk = new Uint8Array(blockSize); nk.set(k,0); k = nk; }
      var o = new Uint8Array(blockSize), i = new Uint8Array(blockSize);
      for (var x=0; x<blockSize; x++) { o[x]=k[x]^0x5c; i[x]=k[x]^0x36; }
      var inner = new Uint8Array(i.length + msg.length); inner.set(i,0); inner.set(msg,i.length);
      var ih = sha256Fallback(inner);
      var outer = new Uint8Array(o.length + ih.length); outer.set(o,0); outer.set(ih,o.length);
      return sha256Fallback(outer);
    }
    // block 1
    var msg = new Uint8Array(salt.length + 4);
    msg.set(salt,0); msg[salt.length]=0; msg[salt.length+1]=0; msg[salt.length+2]=0; msg[salt.length+3]=1;
    var u = hmac(pass, msg);
    var out = new Uint8Array(u);
    for (var n=1; n<iterations; n++) {
      u = hmac(pass, u);
      for (var j=0;j<out.length;j++) out[j] ^= u[j];
    }
    return toHex(out);
  }

  async function hashPassword(password, salt) {
    var iterations = 120000;
    // Try WebCrypto PBKDF2
    try {
      if (global.crypto && crypto.subtle && global.TextEncoder) {
        var keyMaterial = await crypto.subtle.importKey(
          "raw", fromUtf8(password), { name: "PBKDF2" }, false, ["deriveBits"]
        );
        var bits = await crypto.subtle.deriveBits(
          { name: "PBKDF2", salt: fromUtf8(salt), iterations: iterations, hash: "SHA-256" },
          keyMaterial,
          256
        );
        return { algo: "pbkdf2-sha256", iterations: iterations, hash: toHex(bits) };
      }
    } catch (e) {
      // fall through to JS fallback
    }
    // Fallback (fewer iterations for performance in pure JS, still salted+stretched)
    var fbIterations = 5000;
    return { algo: "pbkdf2-sha256-js", iterations: fbIterations, hash: pbkdf2Fallback(password, salt, fbIterations) };
  }

  async function verifyPassword(password, record) {
    if (!record || !record.password) return false;
    var p = record.password;
    if (typeof p === "string") {
      // legacy plain (should not happen) - compare directly then migrate
      return password === p;
    }
    if (p.algo === "pbkdf2-sha256" || p.algo === "pbkdf2-sha256-js") {
      var computed = await hashPasswordWithAlgo(password, p.salt, p.algo, p.iterations);
      return timingSafeEqual(computed, p.hash);
    }
    return false;
  }

  async function hashPasswordWithAlgo(password, salt, algo, iterations) {
    if (algo === "pbkdf2-sha256") {
      try {
        if (global.crypto && crypto.subtle && global.TextEncoder) {
          var keyMaterial = await crypto.subtle.importKey("raw", fromUtf8(password), { name: "PBKDF2" }, false, ["deriveBits"]);
          var bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: fromUtf8(salt), iterations: iterations, hash: "SHA-256" }, keyMaterial, 256);
          return toHex(bits);
        }
      } catch (e) { /* fallback below */ }
      // If we can't use subtle but algo says pbkdf2-sha256, use JS fallback with same params (may be slow but rare)
      return pbkdf2Fallback(password, salt, Math.min(iterations, 20000));
    }
    return pbkdf2Fallback(password, salt, iterations);
  }

  function timingSafeEqual(a, b) {
    var sa = String(a || ""), sb = String(b || "");
    if (sa.length !== sb.length) return false;
    var diff = 0;
    for (var i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
    return diff === 0;
  }

  /* ------------------------- session ------------------------- */
  function makeToken() { return "mst_" + randomHex(16) + "_" + Date.now().toString(36); }

  function saveSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    // keep legacy keys for compatibility with any existing code
    localStorage.setItem("mizan_auth_session_flag", "1");
    localStorage.setItem(LEGACY_TOKEN_KEY, session.token);
    localStorage.setItem(LEGACY_USER_KEY, JSON.stringify({ id: session.userId, email: session.email, name: session.name }));
  }
  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem("mizan_auth_session_flag");
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
    sessionStorage.removeItem("mizan_auth_session");
  }
  function getSession() {
    var s = safeParse(localStorage.getItem(SESSION_KEY), null);
    if (!s || !s.token || !s.userId) return null;
    if (s.expiresAt && new Date(s.expiresAt).getTime() < Date.now()) {
      clearSession();
      return null;
    }
    return s;
  }

  function publicUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      avatar: user.avatar || "",
      createdAt: user.createdAt,
      updatedAt: user.updatedAt || user.createdAt,
      lastLoginAt: user.lastLoginAt || null,
      status: user.status || "active",
      emailVerified: !!user.emailVerified
    };
  }

  function getCurrentUser() {
    var session = getSession();
    if (!session) return null;
    var users = loadUsers();
    var user = users.find(function (u) { return u.id === session.userId; });
    if (!user) { clearSession(); return null; }
    return publicUser(user);
  }

  function requireAuth(opts) {
    opts = opts || {};
    var redirectTo = opts.redirectTo || "../LogIn/login.html";
    var user = getCurrentUser();
    if (!user) {
      var returnTo = (opts.returnTo !== undefined) ? opts.returnTo : (global.location ? (global.location.pathname + global.location.search) : "");
      try { sessionStorage.setItem("mizan_auth_return", returnTo); } catch (e) {}
      global.location.replace(redirectTo);
      return null;
    }
    return user;
  }

  function redirectIfAuthenticated(opts) {
    opts = opts || {};
    var redirectTo = opts.redirectTo || "../pages/ac.html";
    var user = getCurrentUser();
    if (user) { global.location.replace(redirectTo); return user; }
    return null;
  }

  /* ------------------------- auth actions ------------------------- */
  async function register(payload) {
    payload = payload || {};
    var fullName = String(payload.fullName || "").trim();
    var email = normalizeEmail(payload.email);
    var password = String(payload.password || "");
    var confirm = String(payload.confirmPassword || "");

    if (fullName.length < 2) return { ok: false, error: "يرجى إدخال الاسم الكامل (حرفان على الأقل)." };
    if (!isValidEmail(email)) return { ok: false, error: "يرجى إدخال بريد إلكتروني صحيح." };
    if (password.length < 8) return { ok: false, error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل." };
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return { ok: false, error: "كلمة المرور يجب أن تحتوي على حروف وأرقام." };
    if (password !== confirm) return { ok: false, error: "كلمتا المرور غير متطابقتين." };

    var users = loadUsers();
    var exists = users.some(function (u) { return normalizeEmail(u.email) === email; });
    if (exists) return { ok: false, error: "هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول." };

    var salt = randomHex(16);
    var passwordRecord = await hashPassword(password, salt);
    passwordRecord.salt = salt;

    var user = {
      id: uid(),
      fullName: fullName,
      email: email,
      password: passwordRecord,
      avatar: "",
      createdAt: nowISO(),
      updatedAt: nowISO(),
      lastLoginAt: nowISO(),
      status: "active",
      emailVerified: false
    };
    users.push(user);
    saveUsers(users);

    var session = {
      token: makeToken(),
      userId: user.id,
      email: user.email,
      name: user.fullName,
      createdAt: nowISO(),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      remember: true
    };
    saveSession(session);
    return { ok: true, user: publicUser(user) };
  }

  async function login(payload) {
    payload = payload || {};
    var email = normalizeEmail(payload.email);
    var password = String(payload.password || "");
    var remember = !!payload.remember;
    if (!isValidEmail(email)) return { ok: false, error: "يرجى إدخال بريد إلكتروني صحيح." };
    if (!password) return { ok: false, error: "يرجى إدخال كلمة المرور." };

    var users = loadUsers();
    var idx = users.findIndex(function (u) { return normalizeEmail(u.email) === email; });
    if (idx === -1) return { ok: false, error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." };
    var user = users[idx];
    var ok = await verifyPassword(password, user);
    if (!ok) return { ok: false, error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." };

    // migrate legacy/plain password if needed
    if (typeof user.password === "string") {
      var salt = randomHex(16);
      var pr = await hashPassword(password, salt); pr.salt = salt; user.password = pr;
    }
    user.lastLoginAt = nowISO();
    user.updatedAt = nowISO();
    users[idx] = user;
    saveUsers(users);

    var ttl = remember ? SESSION_TTL_MS : SESSION_SHORT_MS;
    var session = { token: makeToken(), userId: user.id, email: user.email, name: user.fullName, createdAt: nowISO(), expiresAt: new Date(Date.now() + ttl).toISOString(), remember: remember };
    saveSession(session);
    return { ok: true, user: publicUser(user) };
  }

  function logout(opts) {
    opts = opts || {};
    clearSession();
    if (opts.redirectTo) global.location.replace(opts.redirectTo);
    return { ok: true };
  }

  async function updateProfile(updates) {
    updates = updates || {};
    var session = getSession();
    if (!session) return { ok: false, error: "الجلسة غير صالحة. يرجى تسجيل الدخول." };
    var users = loadUsers();
    var idx = users.findIndex(function (u) { return u.id === session.userId; });
    if (idx === -1) return { ok: false, error: "المستخدم غير موجود." };
    var user = users[idx];

    if (updates.fullName !== undefined) {
      var name = String(updates.fullName || "").trim();
      if (name.length < 2) return { ok: false, error: "الاسم الكامل قصير جدًا." };
      user.fullName = name;
    }
    if (updates.email !== undefined) {
      var email = normalizeEmail(updates.email);
      if (!isValidEmail(email)) return { ok: false, error: "البريد الإلكتروني غير صحيح." };
      var conflict = users.some(function (u) { return u.id !== user.id && normalizeEmail(u.email) === email; });
      if (conflict) return { ok: false, error: "هذا البريد الإلكتروني مستخدم من حساب آخر." };
      if (email !== normalizeEmail(user.email)) {
        user.email = email;
        user.emailVerified = false; // needs verification in real system
      }
    }
    if (updates.avatar !== undefined) {
      user.avatar = String(updates.avatar || "");
    }
    user.updatedAt = nowISO();
    users[idx] = user;
    saveUsers(users);

    // refresh session name/email
    session.email = user.email;
    session.name = user.fullName;
    saveSession(session);
    return { ok: true, user: publicUser(user) };
  }

  async function changePassword(payload) {
    payload = payload || {};
    var current = String(payload.currentPassword || "");
    var next = String(payload.newPassword || "");
    var confirm = String(payload.confirmPassword || "");
    if (!current) return { ok: false, error: "يرجى إدخال كلمة المرور الحالية." };
    if (next.length < 8) return { ok: false, error: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل." };
    if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) return { ok: false, error: "كلمة المرور الجديدة يجب أن تحتوي على حروف وأرقام." };
    if (next !== confirm) return { ok: false, error: "كلمتا المرور الجديدتان غير متطابقتين." };

    var session = getSession();
    if (!session) return { ok: false, error: "الجلسة غير صالحة." };
    var users = loadUsers();
    var idx = users.findIndex(function (u) { return u.id === session.userId; });
    if (idx === -1) return { ok: false, error: "المستخدم غير موجود." };
    var user = users[idx];
    var ok = await verifyPassword(current, user);
    if (!ok) return { ok: false, error: "كلمة المرور الحالية غير صحيحة." };
    var salt = randomHex(16);
    var pr = await hashPassword(next, salt); pr.salt = salt;
    user.password = pr;
    user.updatedAt = nowISO();
    users[idx] = user;
    saveUsers(users);
    return { ok: true };
  }

  function getInitials(name) {
    var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "U";
    var first = parts[0].charAt(0);
    var last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
    return (first + last).toUpperCase();
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "—";
      return d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
    } catch (e) { return "—"; }
  }

  function maskEmail(email) {
    var e = String(email || "");
    var parts = e.split("@");
    if (parts.length !== 2) return e;
    var name = parts[0];
    var shown = name.length <= 2 ? name.charAt(0) + "*" : name.slice(0, 2) + "***";
    return shown + "@" + parts[1];
  }

  global.MizanAuth = {
    USERS_KEY: USERS_KEY,
    SESSION_KEY: SESSION_KEY,
    normalizeEmail: normalizeEmail,
    isValidEmail: isValidEmail,
    getSession: getSession,
    getCurrentUser: getCurrentUser,
    requireAuth: requireAuth,
    redirectIfAuthenticated: redirectIfAuthenticated,
    register: register,
    login: login,
    logout: logout,
    updateProfile: updateProfile,
    changePassword: changePassword,
    getInitials: getInitials,
    formatDate: formatDate,
    maskEmail: maskEmail,
    loadUsers: loadUsers // exposed for debug/admin only (no passwords exposed via publicUser)
  };
})(window);
