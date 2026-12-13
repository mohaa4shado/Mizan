(function () {
  "use strict";

  if (!window.MizanAuth) {
    console.error("MizanAuth not loaded");
    return;
  }

  // ---------- Auth guard ----------
  var currentUser = MizanAuth.requireAuth({ redirectTo: "../LogIn/login.html" });
  if (!currentUser) return;

  // ---------- Elements ----------
  var heroName = document.getElementById("heroName");
  var avatarPreview = document.getElementById("avatarPreview");
  var avatarInitials = document.getElementById("avatarInitials");
  var avatarImage = document.getElementById("avatarImage");
  var avatarInput = document.getElementById("avatarInput");
  var removeAvatarBtn = document.getElementById("removeAvatarBtn");
  var profileName = document.getElementById("profileName");
  var profileEmail = document.getElementById("profileEmail");
  var profileId = document.getElementById("profileId");
  var profileCreatedAt = document.getElementById("profileCreatedAt");
  var profileLastLogin = document.getElementById("profileLastLogin");
  var profileStatusPill = document.getElementById("profileStatusPill");
  var accountStatusText = document.getElementById("accountStatusText");

  var editProfileBtn = document.getElementById("editProfileBtn");
  var saveProfileBtn = document.getElementById("saveProfileBtn");
  var cancelEditBtn = document.getElementById("cancelEditBtn");
  var profileForm = document.getElementById("profileForm");
  var fullNameInput = document.getElementById("fullNameInput");
  var emailInput = document.getElementById("emailInput");
  var accountIdInput = document.getElementById("accountIdInput");
  var createdAtInput = document.getElementById("createdAtInput");
  var profileFormMessage = document.getElementById("profileFormMessage");
  var saveProfileBtnText = document.getElementById("saveProfileBtnText");

  var passwordForm = document.getElementById("passwordForm");
  var currentPasswordInput = document.getElementById("currentPassword");
  var newPasswordInput = document.getElementById("newPassword");
  var confirmNewPasswordInput = document.getElementById("confirmNewPassword");
  var passwordFormMessage = document.getElementById("passwordFormMessage");
  var changePasswordBtn = document.getElementById("changePasswordBtn");
  var changePasswordBtnText = document.getElementById("changePasswordBtnText");

  var activityList = document.getElementById("activityList");
  var activityEmpty = document.getElementById("activityEmpty");

  var darkModeToggle = document.getElementById("darkModeToggle");
  var notifToggle = document.getElementById("notifToggle");
  var rememberEmailStatus = document.getElementById("rememberEmailStatus");

  var toastEl = document.getElementById("toast");

  var editing = false;
  var settings = loadSettings();

  // ---------- Utilities ----------
  function showToast(message, type) {
    if (settings.notifications === false && type !== "error") return;
    toastEl.textContent = message;
    toastEl.className = "toast " + (type || "");
    void toastEl.offsetWidth;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { toastEl.classList.remove("show"); }, 3000);
  }

  function setInlineMessage(el, msg, type) {
    if (!msg) {
      el.textContent = "";
      el.className = "inline-message hidden";
      return;
    }
    el.textContent = msg;
    el.className = "inline-message " + (type || "error");
  }

  function setFieldError(input, errorId, msg) {
    var el = document.getElementById(errorId);
    if (!el) return;
    if (msg) { el.textContent = msg; el.classList.remove("hidden"); input.classList.add("has-error"); }
    else { el.textContent = ""; el.classList.add("hidden"); input.classList.remove("has-error"); }
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "—";
      return d.toLocaleString("ar-EG", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch (e) { return "—"; }
  }

  function relativeTime(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      var diff = Date.now() - d.getTime();
      var min = Math.floor(diff / 60000);
      if (min < 1) return "الآن";
      if (min < 60) return "منذ " + min + " دقيقة";
      var hr = Math.floor(min / 60);
      if (hr < 24) return "منذ " + hr + " ساعة";
      var day = Math.floor(hr / 24);
      if (day < 7) return "منذ " + day + " يوم";
      return formatDateTime(iso);
    } catch (e) { return ""; }
  }

  // ---------- Settings (per user) ----------
  function settingsKey() { return "mizan_account_settings_" + currentUser.id; }
  function loadSettings() {
    try {
      var raw = localStorage.getItem("mizan_account_settings_" + (currentUser && currentUser.id ? currentUser.id : "anon"));
      var s = raw ? JSON.parse(raw) : null;
      return Object.assign({ darkMode: false, notifications: true }, s || {});
    } catch (e) { return { darkMode: false, notifications: true }; }
  }
  function saveSettings() {
    try { localStorage.setItem(settingsKey(), JSON.stringify(settings)); } catch (e) {}
  }
  function applyDarkMode() {
    document.body.classList.toggle("dark-mode", !!settings.darkMode);
    darkModeToggle.classList.toggle("on", !!settings.darkMode);
    darkModeToggle.setAttribute("aria-checked", String(!!settings.darkMode));
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", settings.darkMode ? "#0f1722" : "#f6f8fb");
  }
  function applyNotifToggle() {
    notifToggle.classList.toggle("on", !!settings.notifications);
    notifToggle.setAttribute("aria-checked", String(!!settings.notifications));
  }

  // ---------- Activity (per user) ----------
  function activityKey() { return "mizan_account_activity_" + currentUser.id; }
  function loadActivity() {
    try {
      var raw = localStorage.getItem(activityKey());
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveActivity(list) {
    try { localStorage.setItem(activityKey(), JSON.stringify(list.slice(0, 30))); } catch (e) {}
  }
  function addActivity(entry) {
    var list = loadActivity();
    list.unshift({
      id: "act_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      type: entry.type || "info",
      title: entry.title || "",
      desc: entry.desc || "",
      at: new Date().toISOString()
    });
    saveActivity(list);
    renderActivity();
  }
  function iconForActivity(type) {
    var map = { login: "login", register: "person_add", profile: "manage_accounts", password: "key", avatar: "photo_camera", logout: "logout", security: "shield" };
    return map[type] || "info";
  }
  function iconClassFor(type) {
    if (type === "password" || type === "security") return "warn";
    if (type === "login" || type === "register" || type === "profile" || type === "avatar") return "success";
    return "";
  }
  function renderActivity() {
    var list = loadActivity();
    if (!list.length) {
      activityList.innerHTML = "";
      activityEmpty.classList.remove("hidden");
      return;
    }
    activityEmpty.classList.add("hidden");
    activityList.innerHTML = list.map(function (item) {
      return '<div class="activity-item">' +
        '<div class="activity-icon ' + iconClassFor(item.type) + '"><span class="material-symbols-outlined">' + iconForActivity(item.type) + '</span></div>' +
        '<div style="min-width:0;flex:1">' +
          '<p class="activity-title">' + escapeHtml(item.title) + '</p>' +
          (item.desc ? '<p class="activity-desc">' + escapeHtml(item.desc) + '</p>' : '') +
        '</div>' +
        '<div class="activity-time" title="' + escapeHtml(formatDateTime(item.at)) + '">' + escapeHtml(relativeTime(item.at)) + '</div>' +
      '</div>';
    }).join("");
  }

  function ensureInitialActivity() {
    var list = loadActivity();
    if (list.length === 0) {
      // seed from account data
      var seed = [];
      if (currentUser.lastLoginAt) seed.push({ id: "seed_login", type: "login", title: "آخر تسجيل دخول", desc: "تم تسجيل الدخول إلى الحساب.", at: currentUser.lastLoginAt });
      if (currentUser.createdAt) seed.push({ id: "seed_reg", type: "register", title: "إنشاء الحساب", desc: "تم إنشاء حسابك بنجاح.", at: currentUser.createdAt });
      if (seed.length) saveActivity(seed);
    }
  }

  // ---------- Render user ----------
  function refreshUser() {
    var u = MizanAuth.getCurrentUser();
    if (!u) { window.location.replace("../LogIn/login.html"); return null; }
    currentUser = u;
    return u;
  }

  function renderUser(user) {
    user = user || currentUser;
    heroName.textContent = (user.fullName || "مستخدم").split(/\s+/)[0];
    profileName.textContent = user.fullName || "—";
    profileEmail.textContent = user.email || "—";
    profileId.textContent = user.id || "—";
    profileCreatedAt.textContent = MizanAuth.formatDate(user.createdAt);
    profileLastLogin.textContent = formatDateTime(user.lastLoginAt);
    accountIdInput.value = user.id || "";
    createdAtInput.value = MizanAuth.formatDate(user.createdAt);
    fullNameInput.value = user.fullName || "";
    emailInput.value = user.email || "";

    var status = user.status === "active" ? "نشط" : (user.status || "نشط");
    profileStatusPill.textContent = status;
    accountStatusText.textContent = status === "نشط" ? "حساب نشط" : status;

    renderAvatar(user);
    renderRememberEmailStatus();
  }

  function renderAvatar(user) {
    user = user || currentUser;
    if (user.avatar) {
      avatarImage.src = user.avatar;
      avatarImage.classList.remove("hidden");
      avatarInitials.classList.add("hidden");
      removeAvatarBtn.disabled = false;
    } else {
      avatarImage.removeAttribute("src");
      avatarImage.classList.add("hidden");
      avatarInitials.classList.remove("hidden");
      avatarInitials.textContent = MizanAuth.getInitials(user.fullName || user.email);
      removeAvatarBtn.disabled = false;
    }
  }

  function renderRememberEmailStatus() {
    try {
      var saved = localStorage.getItem("mizanRememberEmail");
      rememberEmailStatus.textContent = saved ? "مفعّل" : "غير مفعّل";
    } catch (e) { rememberEmailStatus.textContent = "—"; }
  }

  // ---------- Editing ----------
  function setEditingMode(on) {
    editing = !!on;
    fullNameInput.disabled = !editing;
    emailInput.disabled = !editing;
    saveProfileBtn.disabled = !editing;
    cancelEditBtn.disabled = !editing;
    editProfileBtn.disabled = editing;
    editProfileBtn.innerHTML = editing
      ? '<span class="material-symbols-outlined">edit</span>جارٍ التعديل...'
      : '<span class="material-symbols-outlined">edit</span>تعديل البيانات';
    if (editing) {
      fullNameInput.focus();
      setInlineMessage(profileFormMessage, "", "");
    } else {
      setFieldError(fullNameInput, "fullNameError", "");
      setFieldError(emailInput, "emailError", "");
    }
  }

  editProfileBtn.addEventListener("click", function () { setEditingMode(true); });
  cancelEditBtn.addEventListener("click", function () {
    renderUser(currentUser);
    setEditingMode(false);
    setInlineMessage(profileFormMessage, "", "");
  });

  function validateProfileForm() {
    var name = fullNameInput.value.trim();
    var email = emailInput.value.trim();
    var ok = true;
    if (name.length < 2) { setFieldError(fullNameInput, "fullNameError", "يرجى إدخال اسم صحيح."); ok = false; }
    else setFieldError(fullNameInput, "fullNameError", "");
    if (!MizanAuth.isValidEmail(email)) { setFieldError(emailInput, "emailError", "يرجى إدخال بريد إلكتروني صحيح."); ok = false; }
    else setFieldError(emailInput, "emailError", "");
    return ok;
  }

  profileForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!editing) return;
    setInlineMessage(profileFormMessage, "", "");
    if (!validateProfileForm()) return;

    saveProfileBtn.disabled = true;
    saveProfileBtnText.textContent = "جارٍ الحفظ...";

    try {
      var result = await MizanAuth.updateProfile({
        fullName: fullNameInput.value.trim(),
        email: emailInput.value.trim()
      });
      if (!result.ok) {
        setInlineMessage(profileFormMessage, result.error || "تعذر حفظ التغييرات.", "error");
        showToast(result.error || "تعذر حفظ التغييرات", "error");
        return;
      }
      currentUser = result.user;
      renderUser(currentUser);
      setEditingMode(false);
      setInlineMessage(profileFormMessage, "تم حفظ التغييرات بنجاح.", "success");
      showToast("تم حفظ التغييرات بنجاح", "success");
      addActivity({ type: "profile", title: "تم تحديث المعلومات الشخصية", desc: "تم حفظ الاسم أو البريد الإلكتروني." });
    } catch (err) {
      console.error(err);
      setInlineMessage(profileFormMessage, "حدث خطأ غير متوقع أثناء الحفظ.", "error");
    } finally {
      saveProfileBtn.disabled = editing ? false : true;
      saveProfileBtnText.textContent = "حفظ التغييرات";
      if (!editing) { saveProfileBtn.disabled = true; }
    }
  });

  // ---------- Avatar ----------
  avatarInput.addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      showToast("يرجى اختيار صورة PNG أو JPG أو WEBP.", "error");
      avatarInput.value = "";
      return;
    }
    var maxBytes = 1.5 * 1024 * 1024; // 1.5MB
    if (file.size > maxBytes) {
      showToast("حجم الصورة كبير جدًا. الحد الأقصى 1.5 ميجابايت.", "error");
      avatarInput.value = "";
      return;
    }
    var reader = new FileReader();
    reader.onload = async function (ev) {
      var dataUrl = String(ev.target.result || "");
      var result = await MizanAuth.updateProfile({ avatar: dataUrl });
      if (!result.ok) {
        showToast(result.error || "تعذر حفظ الصورة.", "error");
        return;
      }
      currentUser = result.user;
      renderAvatar(currentUser);
      showToast("تم تحديث صورة الملف الشخصي.", "success");
      addActivity({ type: "avatar", title: "تم تحديث صورة الملف الشخصي", desc: "تم رفع صورة جديدة." });
    };
    reader.onerror = function () { showToast("تعذر قراءة الصورة.", "error"); };
    reader.readAsDataURL(file);
    avatarInput.value = "";
  });

  removeAvatarBtn.addEventListener("click", async function () {
    if (!currentUser.avatar) { showToast("لا توجد صورة لإزالتها.", "error"); return; }
    var result = await MizanAuth.updateProfile({ avatar: "" });
    if (!result.ok) { showToast(result.error || "تعذر إزالة الصورة.", "error"); return; }
    currentUser = result.user;
    renderAvatar(currentUser);
    showToast("تم إزالة صورة الملف الشخصي.", "success");
    addActivity({ type: "avatar", title: "تم إزالة صورة الملف الشخصي", desc: "تمت إزالة الصورة الشخصية." });
  });

  // ---------- Password change ----------
  function validatePasswordForm() {
    var current = currentPasswordInput.value;
    var next = newPasswordInput.value;
    var confirm = confirmNewPasswordInput.value;
    var ok = true;
    if (!current) { setFieldError(currentPasswordInput, "currentPasswordError", "أدخل كلمة المرور الحالية."); ok = false; }
    else setFieldError(currentPasswordInput, "currentPasswordError", "");
    if (next.length < 8) { setFieldError(newPasswordInput, "newPasswordError", "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل."); ok = false; }
    else if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) { setFieldError(newPasswordInput, "newPasswordError", "يجب أن تحتوي على حروف وأرقام."); ok = false; }
    else setFieldError(newPasswordInput, "newPasswordError", "");
    if (confirm !== next) { setFieldError(confirmNewPasswordInput, "confirmNewPasswordError", "كلمتا المرور غير متطابقتين."); ok = false; }
    else setFieldError(confirmNewPasswordInput, "confirmNewPasswordError", "");
    return ok;
  }

  [currentPasswordInput, newPasswordInput, confirmNewPasswordInput].forEach(function (inp) {
    inp.addEventListener("input", function () {
      setInlineMessage(passwordFormMessage, "", "");
      inp.classList.remove("has-error");
      var err = inp.parentElement.parentElement.querySelector(".field-error");
      if (err) { err.textContent = ""; err.classList.add("hidden"); }
    });
  });

  passwordForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    setInlineMessage(passwordFormMessage, "", "");
    if (!validatePasswordForm()) return;
    changePasswordBtn.disabled = true;
    changePasswordBtnText.textContent = "جارٍ التحديث...";
    try {
      var result = await MizanAuth.changePassword({
        currentPassword: currentPasswordInput.value,
        newPassword: newPasswordInput.value,
        confirmPassword: confirmNewPasswordInput.value
      });
      if (!result.ok) {
        setInlineMessage(passwordFormMessage, result.error || "تعذر تغيير كلمة المرور.", "error");
        showToast(result.error || "تعذر تغيير كلمة المرور", "error");
        return;
      }
      passwordForm.reset();
      setInlineMessage(passwordFormMessage, "تم تحديث كلمة المرور بنجاح.", "success");
      showToast("تم تحديث كلمة المرور بنجاح", "success");
      addActivity({ type: "password", title: "تم تغيير كلمة المرور", desc: "تم تحديث كلمة المرور بنجاح." });
    } catch (err) {
      console.error(err);
      setInlineMessage(passwordFormMessage, "حدث خطأ غير متوقع.", "error");
    } finally {
      changePasswordBtn.disabled = false;
      changePasswordBtnText.textContent = "تحديث كلمة المرور";
    }
  });

  // ---------- Password toggles ----------
  document.querySelectorAll("[data-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-toggle");
      var input = document.getElementById(id);
      if (!input) return;
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.innerHTML = '<span class="material-symbols-outlined">' + (show ? "visibility_off" : "visibility") + '</span>';
      btn.setAttribute("aria-label", show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
    });
  });

  // ---------- Tabs ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".section-tab[data-section]"));
  var panels = Array.prototype.slice.call(document.querySelectorAll(".section-panel"));
  function showSection(name) {
    tabs.forEach(function (tab) {
      var active = tab.getAttribute("data-section") === name;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    panels.forEach(function (panel) {
      panel.classList.toggle("hidden", panel.id !== "section-" + name);
    });
    try { localStorage.setItem("mizan_ac_last_section_" + currentUser.id, name); } catch (e) {}
  }
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () { showSection(tab.getAttribute("data-section")); });
  });

  // ---------- Settings actions ----------
  darkModeToggle.addEventListener("click", function () {
    settings.darkMode = !settings.darkMode;
    saveSettings();
    applyDarkMode();
    showToast(settings.darkMode ? "تم تفعيل الوضع الداكن." : "تم تفعيل الوضع الفاتح.", "success");
  });
  notifToggle.addEventListener("click", function () {
    settings.notifications = !settings.notifications;
    saveSettings();
    applyNotifToggle();
    // always show this one
    var prev = settings.notifications;
    toastEl.textContent = prev ? "تم تفعيل الإشعارات." : "تم إيقاف الإشعارات.";
    toastEl.className = "toast success show";
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2500);
  });

  // ---------- Logout ----------
  function doLogout() {
    addActivity({ type: "logout", title: "تسجيل الخروج", desc: "تم تسجيل الخروج من الحساب." });
    MizanAuth.logout({ redirectTo: "../LogIn/login.html" });
  }
  document.getElementById("logoutBtn").addEventListener("click", doLogout);
  document.getElementById("logoutBtnTop").addEventListener("click", doLogout);

  // ---------- Cross-tab sync ----------
  window.addEventListener("storage", function (e) {
    if (!e.key) return;
    if (e.key === MizanAuth.USERS_KEY || e.key === MizanAuth.SESSION_KEY) {
      var u = MizanAuth.getCurrentUser();
      if (!u) { window.location.replace("../LogIn/login.html"); return; }
      currentUser = u;
      if (!editing) renderUser(currentUser);
    }
    if (e.key === activityKey()) renderActivity();
  });

  // ---------- Init ----------
  ensureInitialActivity();
  // Add login activity once per session view
  (function recordSessionVisit() {
    try {
      var flagKey = "mizan_ac_visit_" + currentUser.id;
      var last = sessionStorage.getItem(flagKey);
      if (!last) {
        addActivity({ type: "login", title: "تم فتح الحساب الشخصي", desc: "تم الدخول إلى لوحة الحساب." });
        sessionStorage.setItem(flagKey, String(Date.now()));
      }
    } catch (e) {}
  })();

  renderUser(currentUser);
  renderActivity();
  applyDarkMode();
  applyNotifToggle();

  // Restore last section
  var lastSection = "personal";
  try { lastSection = localStorage.getItem("mizan_ac_last_section_" + currentUser.id) || "personal"; } catch (e) {}
  var allowed = { personal: 1, security: 1, activity: 1, settings: 1 };
  showSection(allowed[lastSection] ? lastSection : "personal");
})();
