/* =========================================
   MIZAN LOGIN PAGE
========================================= */

const $ = (id) => document.getElementById(id);

const form = $("loginForm");
const emailInput = $("email");
const passwordInput = $("password");
const message = $("formMessage");
const button = $("loginButton");
const buttonText = $("loginButtonText");
const spinner = $("loginSpinner");
const rememberMe = $("rememberMe");

let toastTimer;

/* =========================================
   AUTH GUARD
========================================= */
if (window.MizanAuth) {
  MizanAuth.redirectIfAuthenticated({ redirectTo: "../pages/ac.html" });
}

/* =========================================
   DARK / LIGHT MODE
========================================= */
const themeToggle = $("themeToggle");
const themeLabel = $("themeLabel");
const themeIcon = $("themeIcon");
const themeMeta = $("themeColorMeta");

function applyTheme(theme) {
  const isLight = theme === "light";
  document.body.classList.toggle("light-mode", isLight);
  document.documentElement.style.colorScheme = isLight ? "light" : "dark";
  themeMeta.setAttribute("content", isLight ? "#f3f5f7" : "#111820");
  themeLabel.textContent = isLight ? "الوضع الداكن" : "الوضع الفاتح";
  themeToggle.setAttribute("aria-label", isLight ? "التبديل إلى الوضع الداكن" : "التبديل إلى الوضع الفاتح");
  themeIcon.innerHTML = isLight
    ? '<path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20.9 13Z" />'
    : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>';
  try { localStorage.setItem("mizanTheme", theme); } catch (error) {}
}

let savedTheme = "dark";
try { savedTheme = localStorage.getItem("mizanTheme") || "dark"; } catch (error) { savedTheme = "dark"; }
applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("light-mode") ? "dark" : "light";
  applyTheme(nextTheme);
});

/* =========================================
   TOAST NOTIFICATION
========================================= */
function showToast(text) {
  const toast = $("toast");
  toast.textContent = text;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.classList.add("hidden"); }, 3200);
}

/* =========================================
   FIELD VALIDATION
========================================= */
function setFieldError(field, errorId, hasError, msg) {
  const el = $(errorId);
  if (msg) el.textContent = msg;
  el.classList.toggle("hidden", !hasError);
  field.setAttribute("aria-invalid", String(hasError));
  field.classList.toggle("ring-2", hasError);
  field.classList.toggle("ring-rose-500/50", hasError);
}

function showFormMessage(text, type) {
  type = type || "error";
  message.textContent = text;
  message.className = "rounded-lg border px-4 py-3 text-sm";
  if (type === "success") {
    message.classList.add("border-emerald-500/30", "bg-emerald-500/10", "text-emerald-400");
  } else {
    message.classList.add("border-rose-500/30", "bg-rose-500/10", "text-rose-400");
  }
  message.classList.remove("hidden");
}

function hideFormMessage() {
  message.classList.add("hidden");
  message.textContent = "";
}

/* =========================================
   SHOW / HIDE PASSWORD
========================================= */
$("togglePassword").addEventListener("click", () => {
  const isHidden = passwordInput.type === "password";
  passwordInput.type = isHidden ? "text" : "password";
  $("togglePassword").setAttribute("aria-label", isHidden ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
  $("eyeIcon").innerHTML = isHidden
    ? '<path d="M3 3 21 21"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4-.8"/>'
    : '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
});

/* =========================================
   CLEAR ERRORS WHILE TYPING
========================================= */
emailInput.addEventListener("input", () => { setFieldError(emailInput, "emailError", false); hideFormMessage(); });
passwordInput.addEventListener("input", () => { setFieldError(passwordInput, "passwordError", false); hideFormMessage(); });

/* =========================================
   REMEMBER EMAIL
========================================= */
try {
  const savedEmail = localStorage.getItem("mizanRememberEmail");
  if (savedEmail) { emailInput.value = savedEmail; rememberMe.checked = true; }
} catch (error) {}

/* =========================================
   LOGIN FORM
========================================= */
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideFormMessage();

  const emailVal = emailInput.value.trim();
  const passwordVal = passwordInput.value;
  const emailInvalid = !emailVal || !MizanAuth.isValidEmail(emailVal);
  const passwordInvalid = !passwordVal;

  setFieldError(emailInput, "emailError", emailInvalid, !emailVal ? "يرجى إدخال البريد الإلكتروني." : "صيغة البريد الإلكتروني غير صحيحة.");
  setFieldError(passwordInput, "passwordError", passwordInvalid, "يرجى إدخال كلمة المرور.");

  if (emailInvalid || passwordInvalid) {
    showFormMessage("يرجى إدخال البريد الإلكتروني وكلمة المرور بشكل صحيح.");
    (emailInvalid ? emailInput : passwordInput).focus();
    return;
  }

  button.disabled = true;
  button.classList.add("cursor-wait", "opacity-80");
  buttonText.textContent = "PLEASE WAIT...";
  spinner.classList.remove("hidden");

  try {
    const result = await MizanAuth.login({ email: emailVal, password: passwordVal, remember: rememberMe.checked });
    if (!result.ok) {
      showFormMessage(result.error || "فشل تسجيل الدخول.");
      return;
    }

    // Remember email
    try {
      if (rememberMe.checked) localStorage.setItem("mizanRememberEmail", emailVal);
      else localStorage.removeItem("mizanRememberEmail");
      // clean old key
      sessionStorage.removeItem("mizanRememberUsername");
    } catch (e) {}

    // Record login activity
    try {
      const actKey = "mizan_account_activity_" + result.user.id;
      const list = JSON.parse(localStorage.getItem(actKey) || "[]");
      list.unshift({ id: "act_login_" + Date.now(), type: "login", title: "تسجيل دخول ناجح", desc: "تم تسجيل الدخول إلى الحساب.", at: new Date().toISOString() });
      localStorage.setItem(actKey, JSON.stringify(list.slice(0, 30)));
    } catch (e) {}

    showFormMessage("تم تسجيل الدخول بنجاح. جارٍ التحويل...", "success");
    showToast("مرحباً " + (result.user.fullName || ""));

    const returnTo = sessionStorage.getItem("mizan_auth_return");
    sessionStorage.removeItem("mizan_auth_return");
    const destination = (returnTo && returnTo.indexOf("ac.html") !== -1) ? returnTo : "../pages/ac.html";
    setTimeout(() => { window.location.href = destination; }, 700);
  } catch (error) {
    console.error(error);
    showFormMessage("حدث خطأ أثناء تسجيل الدخول. حاول مرة أخرى.");
  } finally {
    button.disabled = false;
    button.classList.remove("cursor-wait", "opacity-80");
    buttonText.textContent = "LOGIN";
    spinner.classList.add("hidden");
  }
});

/* =========================================
   FORGOT PASSWORD MODAL
========================================= */
const modal = $("forgotModal");
const forgotPassword = $("forgotPassword");
const closeModalButton = $("closeModal");
const resetForm = $("resetForm");

function lockPageScroll() {
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.overflow = "hidden";
  document.body.style.paddingLeft = scrollbarWidth > 0 ? `${scrollbarWidth}px` : "";
}
function unlockPageScroll() {
  document.body.style.overflow = "";
  document.body.style.paddingLeft = "";
}
function openModal() {
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  lockPageScroll();
  setTimeout(() => { $("resetEmail").focus(); }, 100);
}
function closeModal() {
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  unlockPageScroll();
  forgotPassword.focus();
}

forgotPassword.addEventListener("click", openModal);
closeModalButton.addEventListener("click", closeModal);
modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
});

resetForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const resetEmail = $("resetEmail");
  const resetEmailError = $("resetEmailError");
  const resetMessage = $("resetMessage");
  const value = resetEmail.value.trim();
  const valid = MizanAuth.isValidEmail(value);

  resetEmailError.classList.toggle("hidden", valid);
  resetEmail.setAttribute("aria-invalid", String(!valid));
  resetMessage.classList.add("hidden");
  resetMessage.className = "hidden rounded-lg border px-3 py-2 text-sm";

  if (!valid) { resetEmail.focus(); return; }

  const users = MizanAuth.loadUsers();
  const exists = users.some((u) => MizanAuth.normalizeEmail(u.email) === MizanAuth.normalizeEmail(value));

  resetMessage.classList.remove("hidden");
  if (exists) {
    resetMessage.className = "rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400";
    resetMessage.textContent = "تم العثور على الحساب. لأن هذه نسخة محلية بدون خادم بريد، يمكنك إنشاء كلمة مرور جديدة عبر التواصل مع مسؤول النظام أو إعادة إنشاء الحساب من صفحة التسجيل (للتطوير).";
  } else {
    resetMessage.className = "rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-400";
    resetMessage.textContent = "لم يتم العثور على حساب بهذا البريد الإلكتروني. تأكد من البريد أو أنشئ حساباً جديداً.";
  }
});

$("resetEmail").addEventListener("input", () => {
  $("resetEmailError").classList.add("hidden");
  $("resetEmail").setAttribute("aria-invalid", "false");
});
