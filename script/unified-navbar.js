(function () {
  "use strict";

  var AUTH_SESSION_KEY = "mizan_auth_session";
  var AUTH_TOKEN_KEY = "mizan_auth_token";
  var AUTH_USER_KEY = "mizan_auth_user";

  function isLoginPage() {
    var p = window.location.pathname.toLowerCase();
    return p.includes("/login/") || p.includes("login.html");
  }

  function getBasePath() {
    return window.location.pathname.includes("/pages/") ? "../" : "./";
  }

  function hasSession() {
    try {
      var session = localStorage.getItem(AUTH_SESSION_KEY);
      var token = localStorage.getItem(AUTH_TOKEN_KEY);
      return !!(session || token);
    } catch (e) {
      return false;
    }
  }

  function clearAuth() {
    var keys = [
      AUTH_SESSION_KEY,
      AUTH_TOKEN_KEY,
      AUTH_USER_KEY,
      "mizan_auth",
      "mizan_token",
      "mizan_user",
      "auth_token",
      "access_token",
      "refresh_token",
      "user_session",
      "mizanRememberUsername"
    ];
    keys.forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
      try { sessionStorage.removeItem(k); } catch (e) {}
    });
    // Clear any other mizan auth-like keys without touching app data
    try {
      var toRemoveLocal = [];
      for (var i = 0; i < localStorage.length; i++) {
        var lk = localStorage.key(i);
        if (!lk) continue;
        if (/^(mizan_)?(auth|token|session)/i.test(lk) || /remember/i.test(lk)) {
          toRemoveLocal.push(lk);
        }
      }
      toRemoveLocal.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
    try {
      var toRemoveSession = [];
      for (var j = 0; j < sessionStorage.length; j++) {
        var sk = sessionStorage.key(j);
        if (!sk) continue;
        if (/^(mizan_)?(auth|token|session|user)/i.test(sk) || /remember/i.test(sk)) {
          toRemoveSession.push(sk);
        }
      }
      toRemoveSession.forEach(function (k) { sessionStorage.removeItem(k); });
    } catch (e) {}
  }

  function getDisplayName() {
    try {
      var raw = localStorage.getItem(AUTH_USER_KEY);
      if (raw) {
        var u = JSON.parse(raw);
        if (u && (u.name || u.username)) return u.name || u.username;
      }
    } catch (e) {}
    return "الحساب";
  }

  function enforceAuth() {
    if (isLoginPage()) return;
    if (!hasSession()) {
      var base = getBasePath();
      // Avoid redirect loop
      var target = base + "LogIn/login.html";
      window.location.replace(target);
    }
  }

  function createUnifiedNavbar() {
    var basePath = getBasePath();
    var logoPath = basePath + "pic/Mizan Logo 02.png";
    var displayName = getDisplayName();

    var navbar = document.createElement("header");
    navbar.className = "unified-navbar";
    navbar.setAttribute("dir", "rtl");

    navbar.innerHTML =
      '<div class="unified-navbar-container">' +
        '<div class="unified-navbar-right">' +
          '<a href="' + basePath + 'index.html" class="unified-navbar-brand" aria-label="الصفحة الرئيسية">' +
            '<img src="' + logoPath + '" alt="شعار ميزان" class="unified-navbar-logo" />' +
            '<div class="unified-navbar-brand-text">' +
              '<div class="unified-navbar-brand-name">ميزان</div>' +
            '</div>' +
          '</a>' +
        '</div>' +
        '<div class="unified-navbar-left">' +
          '<a href="' + basePath + 'index.html" class="unified-navbar-icon-btn" title="الصفحة الرئيسية" aria-label="الصفحة الرئيسية">' +
            '<span class="material-symbols-outlined">home</span>' +
            '<span class="unified-navbar-btn-label">الرئيسية</span>' +
          '</a>' +
          '<button type="button" class="unified-navbar-icon-btn" id="mizanNotificationsBtn" title="الإشعارات" aria-label="الإشعارات">' +
            '<span class="material-symbols-outlined" data-icon="notifications">notifications</span>' +
            '<span class="unified-navbar-btn-label">الإشعارات</span>' +
          '</button>' +
          '<a href="' + basePath + 'pages/ac.html" class="unified-navbar-icon-btn" title="الحساب" aria-label="الحساب">' +
            '<span class="material-symbols-outlined">account_circle</span>' +
            '<span class="unified-navbar-btn-label" id="mizanNavbarUserName">' + escapeHtml(displayName) + '</span>' +
          '</a>' +
          '<button type="button" class="unified-navbar-icon-btn unified-navbar-logout-btn" id="mizanLogoutBtn" title="تسجيل الخروج" aria-label="تسجيل الخروج">' +
            '<span class="material-symbols-outlined">logout</span>' +
            '<span class="unified-navbar-btn-label">تسجيل الخروج</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    return navbar;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function injectNavbarStyles() {
    if (document.getElementById("unified-navbar-styles")) return;

    var style = document.createElement("style");
    style.id = "unified-navbar-styles";
    style.textContent = "\
      .unified-navbar {\
        position: fixed;\
        top: 0;\
        left: 0;\
        right: 0;\
        z-index: 1000;\
        background: rgba(255, 255, 255, 0.95);\
        backdrop-filter: blur(12px);\
        -webkit-backdrop-filter: blur(12px);\
        border-bottom: 1px solid rgba(194, 224, 255, 0.6);\
        box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.05), 0 1px 2px -1px rgb(0 0 0 / 0.05);\
        font-family: \"Tajawal\", \"Cairo\", sans-serif;\
      }\
      .unified-navbar-container {\
        max-width: 1400px;\
        margin: 0 auto;\
        padding: 0 2rem;\
        height: 80px;\
        display: flex;\
        align-items: center;\
        justify-content: space-between;\
        gap: 2rem;\
      }\
      .unified-navbar-right {\
        display: flex;\
        align-items: center;\
        gap: 2rem;\
        flex: 1;\
      }\
      .unified-navbar-brand {\
        display: flex;\
        align-items: center;\
        gap: 0.75rem;\
        text-decoration: none;\
        color: var(--mizan-text-primary, #08314d);\
        transition: opacity 0.2s ease;\
      }\
      .unified-navbar-brand:hover { opacity: 0.8; }\
      .unified-navbar-logo {\
        width: 48px;\
        height: 48px;\
        object-fit: contain;\
        border-radius: 12px;\
      }\
      .unified-navbar-brand-text {\
        display: flex;\
        flex-direction: column;\
        gap: 0.125rem;\
      }\
      .unified-navbar-brand-name {\
        font-size: 1.25rem;\
        font-weight: 800;\
        line-height: 1.2;\
      }\
      .unified-navbar-brand-subtitle {\
        font-size: 0.75rem;\
        font-weight: 600;\
        color: var(--mizan-text-secondary, #3d5f7c);\
        line-height: 1.2;\
      }\
      .unified-navbar-left {\
        display: flex;\
        align-items: center;\
        gap: 0.5rem;\
      }\
      .unified-navbar-icon-btn {\
        display: flex;\
        align-items: center;\
        gap: 0.5rem;\
        padding: 0.625rem 0.875rem;\
        background: transparent;\
        border: none;\
        border-radius: 12px;\
        color: var(--mizan-text-secondary, #3d5f7c);\
        cursor: pointer;\
        text-decoration: none;\
        font-family: \"Tajawal\", \"Cairo\", sans-serif;\
        font-size: 0.875rem;\
        font-weight: 600;\
        transition: all 0.2s ease;\
        white-space: nowrap;\
      }\
      .unified-navbar-icon-btn:hover {\
        background: rgba(0, 98, 137, 0.08);\
        color: var(--mizan-primary, #006289);\
      }\
      .unified-navbar-icon-btn:active { transform: scale(0.95); }\
      .unified-navbar-icon-btn .material-symbols-outlined {\
        font-size: 1.25rem;\
        font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;\
      }\
      .unified-navbar-btn-label { display: inline; }\
      .unified-navbar-logout-btn {\
        color: #b42318;\
      }\
      .unified-navbar-logout-btn:hover {\
        background: rgba(220, 38, 38, 0.08);\
        color: #b42318;\
      }\
      .unified-navbar-avatar {\
        width: 42px;\
        height: 42px;\
        border-radius: 50%;\
        overflow: hidden;\
        border: 2px solid rgba(0, 186, 255, 0.3);\
        cursor: pointer;\
        transition: all 0.2s ease;\
        margin-right: 0.5rem;\
      }\
      .unified-navbar-avatar:hover {\
        border-color: var(--mizan-primary, #006289);\
        box-shadow: 0 0 0 3px rgba(0, 98, 137, 0.1);\
      }\
      .unified-navbar-avatar img { width: 100%; height: 100%; object-fit: cover; }\
      body { padding-top: 80px; }\
      .mizan-logout-overlay {\
        position: fixed;\
        inset: 0;\
        background: rgba(15, 23, 42, 0.45);\
        display: none;\
        align-items: center;\
        justify-content: center;\
        z-index: 2000;\
        padding: 1rem;\
        backdrop-filter: blur(4px);\
        -webkit-backdrop-filter: blur(4px);\
      }\
      .mizan-logout-overlay.show { display: flex; }\
      .mizan-logout-dialog {\
        width: min(100%, 420px);\
        background: #fff;\
        border-radius: 20px;\
        box-shadow: 0 20px 60px rgba(15, 23, 42, 0.2);\
        border: 1px solid rgba(226, 232, 240, 0.9);\
        padding: 1.5rem;\
        font-family: \"Cairo\", \"Tajawal\", sans-serif;\
        direction: rtl;\
      }\
      .mizan-logout-dialog-icon {\
        width: 56px;\
        height: 56px;\
        border-radius: 16px;\
        background: #fef2f2;\
        color: #dc2626;\
        display: flex;\
        align-items: center;\
        justify-content: center;\
        margin-bottom: 1rem;\
      }\
      .mizan-logout-dialog-icon .material-symbols-outlined { font-size: 28px; }\
      .mizan-logout-dialog h3 {\
        margin: 0 0 0.5rem;\
        font-size: 1.25rem;\
        font-weight: 800;\
        color: #0f172a;\
      }\
      .mizan-logout-dialog p {\
        margin: 0;\
        color: #64748b;\
        line-height: 1.8;\
        font-size: 0.95rem;\
      }\
      .mizan-logout-actions {\
        display: flex;\
        gap: 0.75rem;\
        margin-top: 1.5rem;\
      }\
      .mizan-logout-actions button {\
        flex: 1;\
        border: 0;\
        border-radius: 12px;\
        padding: 0.85rem 1rem;\
        font-family: inherit;\
        font-size: 0.95rem;\
        font-weight: 700;\
        cursor: pointer;\
        transition: all 0.2s ease;\
      }\
      .mizan-logout-cancel {\
        background: #f1f5f9;\
        color: #334155;\
      }\
      .mizan-logout-cancel:hover { background: #e2e8f0; }\
      .mizan-logout-confirm {\
        background: #dc2626;\
        color: #fff;\
      }\
      .mizan-logout-confirm:hover { background: #b91c1c; }\
      @media (max-width: 768px) {\
        .unified-navbar-container { padding: 0 1rem; height: 70px; }\
        body { padding-top: 70px; }\
        .unified-navbar-logo { width: 42px; height: 42px; }\
        .unified-navbar-brand-name { font-size: 1.125rem; }\
        .unified-navbar-brand-subtitle { font-size: 0.7rem; }\
        .unified-navbar-btn-label { display: none; }\
        .unified-navbar-icon-btn { padding: 0.5rem; }\
        .unified-navbar-avatar { width: 38px; height: 38px; }\
        .mizan-logout-actions { flex-direction: column-reverse; }\
      }\
      @media (max-width: 480px) {\
        .unified-navbar-container { padding: 0 0.75rem; }\
        .unified-navbar-brand-text { display: none; }\
      }\
    ";
    document.head.appendChild(style);
  }

  function ensureLogoutDialog() {
    var existing = document.getElementById("mizanLogoutOverlay");
    if (existing) return existing;

    var overlay = document.createElement("div");
    overlay.id = "mizanLogoutOverlay";
    overlay.className = "mizan-logout-overlay";
    overlay.innerHTML =
      '<div class="mizan-logout-dialog" role="dialog" aria-modal="true" aria-labelledby="mizanLogoutTitle">' +
        '<div class="mizan-logout-dialog-icon"><span class="material-symbols-outlined">logout</span></div>' +
        '<h3 id="mizanLogoutTitle">تسجيل الخروج</h3>' +
        '<p>هل أنت متأكد أنك تريد تسجيل الخروج من النظام؟ سيتم إنهاء الجلسة الحالية والعودة إلى صفحة تسجيل الدخول.</p>' +
        '<div class="mizan-logout-actions">' +
          '<button type="button" class="mizan-logout-cancel" id="mizanLogoutCancel">إلغاء</button>' +
          '<button type="button" class="mizan-logout-confirm" id="mizanLogoutConfirm">تسجيل الخروج</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeLogoutDialog();
    });

    var cancel = overlay.querySelector("#mizanLogoutCancel");
    var confirm = overlay.querySelector("#mizanLogoutConfirm");
    if (cancel) cancel.addEventListener("click", closeLogoutDialog);
    if (confirm) confirm.addEventListener("click", function () {
      performLogout();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeLogoutDialog();
    });

    return overlay;
  }

  function openLogoutDialog() {
    var overlay = ensureLogoutDialog();
    overlay.classList.add("show");
    var confirm = overlay.querySelector("#mizanLogoutConfirm");
    if (confirm) confirm.focus();
  }

  function closeLogoutDialog() {
    var overlay = document.getElementById("mizanLogoutOverlay");
    if (overlay) overlay.classList.remove("show");
  }

  function performLogout() {
    clearAuth();
    var base = getBasePath();
    window.location.replace(base + "LogIn/login.html");
  }

  function bindLogout() {
    var btn = document.getElementById("mizanLogoutBtn");
    if (!btn || btn.__mizanBound) return;
    btn.__mizanBound = true;
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      openLogoutDialog();
    });
  }

  function init() {
    // Enforce auth before rendering protected page content/navbar
    enforceAuth();
    if (isLoginPage()) return;

    injectNavbarStyles();

    // Remove existing navbars
    var existingHeaders = document.querySelectorAll(
      "header.topbar, header.app-navbar, .navbar"
    );
    existingHeaders.forEach(function (h) {
      if (!h.classList.contains("unified-navbar")) {
        h.style.display = "none";
      }
    });

    // Add unified navbar if not login page
    if (!document.querySelector(".unified-navbar")) {
      var navbar = createUnifiedNavbar();
      document.body.insertBefore(navbar, document.body.firstChild);
    }

    bindLogout();
  }

  // Expose minimal API for login page / other scripts
  window.MizanAuth = window.MizanAuth || {};
  window.MizanAuth.keys = {
    session: AUTH_SESSION_KEY,
    token: AUTH_TOKEN_KEY,
    user: AUTH_USER_KEY
  };
  window.MizanAuth.hasSession = hasSession;
  window.MizanAuth.clear = clearAuth;
  window.MizanAuth.logout = performLogout;
  window.MizanAuth.setSession = function (user) {
    try {
      var username = (user && (user.username || user.name)) || "مستخدم";
      var payload = {
        username: username,
        name: (user && user.name) || username,
        loginAt: new Date().toISOString()
      };
      localStorage.setItem(AUTH_SESSION_KEY, "1");
      localStorage.setItem(AUTH_TOKEN_KEY, "mizan-session-" + Date.now());
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
