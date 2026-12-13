(function () {
  "use strict";

  if (!window.MizanAuth) {
    console.error("MizanAuth not loaded");
    return;
  }

  // Redirect already-authenticated users to their account
  MizanAuth.redirectIfAuthenticated({ redirectTo: "ac.html" });

  var form = document.getElementById("registerForm");
  var fullName = document.getElementById("fullName");
  var email = document.getElementById("email");
  var password = document.getElementById("password");
  var confirmPassword = document.getElementById("confirmPassword");
  var submitBtn = document.getElementById("submitBtn");
  var submitBtnText = document.getElementById("submitBtnText");
  var submitSpinner = document.getElementById("submitSpinner");
  var formMessage = document.getElementById("formMessage");
  var strengthBar = document.getElementById("passwordStrengthBar");
  var strengthText = document.getElementById("passwordStrengthText");

  function showToast(message, type) {
    var el = document.getElementById("toast");
    el.textContent = message;
    el.className = "app-toast " + (type || "");
    el.classList.remove("hidden");
    // force reflow then show
    void el.offsetWidth;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      el.classList.remove("show");
      setTimeout(function () { el.classList.add("hidden"); }, 250);
    }, 3200);
  }

  function setError(input, id, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.remove("hidden");
      input.classList.add("has-error");
      input.classList.remove("has-success");
    } else {
      el.textContent = "";
      el.classList.add("hidden");
      input.classList.remove("has-error");
    }
  }

  function setSuccess(input) {
    input.classList.remove("has-error");
    input.classList.add("has-success");
  }

  function clearFormMessage() {
    formMessage.textContent = "";
    formMessage.className = "form-message hidden";
  }
  function showFormMessage(msg, type) {
    formMessage.textContent = msg;
    formMessage.className = "form-message " + (type || "error");
  }

  function validateName(show) {
    var v = fullName.value.trim();
    if (!v) { if (show) setError(fullName, "fullNameError", "يرجى إدخال الاسم الكامل."); return false; }
    if (v.length < 2) { if (show) setError(fullName, "fullNameError", "الاسم قصير جدًا."); return false; }
    setError(fullName, "fullNameError", ""); setSuccess(fullName); return true;
  }
  function validateEmail(show) {
    var v = email.value.trim();
    if (!v) { if (show) setError(email, "emailError", "يرجى إدخال البريد الإلكتروني."); return false; }
    if (!MizanAuth.isValidEmail(v)) { if (show) setError(email, "emailError", "صيغة البريد الإلكتروني غير صحيحة."); return false; }
    // uniqueness hint (soft check)
    var users = MizanAuth.loadUsers();
    var exists = users.some(function (u) { return MizanAuth.normalizeEmail(u.email) === MizanAuth.normalizeEmail(v); });
    if (exists) { if (show) setError(email, "emailError", "هذا البريد الإلكتروني مسجل بالفعل."); return false; }
    setError(email, "emailError", ""); setSuccess(email); return true;
  }
  function passwordScore(pw) {
    var s = 0;
    if (!pw) return 0;
    if (pw.length >= 8) s++;
    if (pw.length >= 12) s++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
    if (/\d/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return Math.min(s, 5);
  }
  function renderStrength() {
    var pw = password.value;
    var score = passwordScore(pw);
    var pct = (score / 5) * 100;
    var colors = ["#f87171", "#fb923c", "#f59e0b", "#84cc16", "#16a34a"];
    var labels = ["ضعيفة جدًا", "ضعيفة", "متوسطة", "جيدة", "قوية"];
    strengthBar.style.width = (pw ? Math.max(8, pct) : 0) + "%";
    strengthBar.style.backgroundColor = pw ? colors[Math.max(0, score - 1)] : "#f87171";
    strengthText.textContent = "قوة كلمة المرور: " + (pw ? labels[Math.max(0, score - 1)] : "—");
  }
  function validatePassword(show) {
    var v = password.value;
    if (!v) { if (show) setError(password, "passwordError", "يرجى إدخال كلمة المرور."); return false; }
    if (v.length < 8) { if (show) setError(password, "passwordError", "كلمة المرور يجب أن تكون 8 أحرف على الأقل."); return false; }
    if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) { if (show) setError(password, "passwordError", "يجب أن تحتوي كلمة المرور على حروف وأرقام."); return false; }
    setError(password, "passwordError", ""); setSuccess(password); return true;
  }
  function validateConfirm(show) {
    var v = confirmPassword.value;
    if (!v) { if (show) setError(confirmPassword, "confirmPasswordError", "يرجى تأكيد كلمة المرور."); return false; }
    if (v !== password.value) { if (show) setError(confirmPassword, "confirmPasswordError", "كلمتا المرور غير متطابقتين."); return false; }
    setError(confirmPassword, "confirmPasswordError", ""); setSuccess(confirmPassword); return true;
  }

  fullName.addEventListener("input", function () { clearFormMessage(); validateName(false); });
  fullName.addEventListener("blur", function () { validateName(true); });
  email.addEventListener("input", function () { clearFormMessage(); validateEmail(false); });
  email.addEventListener("blur", function () { validateEmail(true); });
  password.addEventListener("input", function () { clearFormMessage(); renderStrength(); validatePassword(false); if (confirmPassword.value) validateConfirm(false); });
  password.addEventListener("blur", function () { validatePassword(true); });
  confirmPassword.addEventListener("input", function () { clearFormMessage(); validateConfirm(false); });
  confirmPassword.addEventListener("blur", function () { validateConfirm(true); });

  // toggle password visibility
  document.querySelectorAll("[data-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-toggle");
      var input = document.getElementById(id);
      if (!input) return;
      var isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.setAttribute("aria-label", isHidden ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
      btn.innerHTML = isHidden
        ? '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.5 10.5 0 0112 5c5 0 9 5 9 7a9.8 9.8 0 01-3.2 3.8M6.2 6.2C3.9 7.6 3 10.3 3 12c0 2 4 7 9 7 1.2 0 2.3-.3 3.3-.8"/></svg>'
        : '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    });
  });

  // Social buttons (not implemented)
  function socialNotice() { showToast("تسجيل الدخول عبر الشبكات الاجتماعية غير مفعّل حالياً.", "error"); }
  var g = document.getElementById("googleSignupBtn");
  var f = document.getElementById("facebookSignupBtn");
  if (g) g.addEventListener("click", socialNotice);
  if (f) f.addEventListener("click", socialNotice);

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearFormMessage();
    var ok = [validateName(true), validateEmail(true), validatePassword(true), validateConfirm(true)].every(Boolean);
    if (!ok) {
      showFormMessage("يرجى تصحيح الحقول المميزة ثم المحاولة مرة أخرى.", "error");
      return;
    }

    submitBtn.disabled = true;
    submitBtnText.textContent = "جارٍ إنشاء الحساب...";
    submitSpinner.classList.remove("hidden");

    try {
      var result = await MizanAuth.register({
        fullName: fullName.value.trim(),
        email: email.value.trim(),
        password: password.value,
        confirmPassword: confirmPassword.value
      });
      if (!result.ok) {
        showFormMessage(result.error || "تعذر إنشاء الحساب.", "error");
        if ((result.error || "").indexOf("البريد") !== -1) setError(email, "emailError", result.error);
        return;
      }
      showFormMessage("تم إنشاء الحساب بنجاح! جارٍ تحويلك إلى حسابك الشخصي...", "success");
      showToast("تم إنشاء الحساب بنجاح", "success");
      // Record initial activity for the new account
      try {
        var actKey = "mizan_account_activity_" + result.user.id;
        var now = new Date().toISOString();
        localStorage.setItem(actKey, JSON.stringify([
          { id: "act_reg_" + Date.now(), type: "register", title: "تم إنشاء الحساب", desc: "تم إنشاء حساب جديد بالبريد الإلكتروني " + result.user.email, at: now }
        ]));
      } catch (e) {}
      form.reset();
      renderStrength();
      setTimeout(function () { window.location.href = "ac.html"; }, 900);
    } catch (err) {
      console.error(err);
      showFormMessage("حدث خطأ غير متوقع. حاول مرة أخرى.", "error");
    } finally {
      submitBtn.disabled = false;
      submitBtnText.textContent = "إنشاء الحساب";
      submitSpinner.classList.add("hidden");
    }
  });
})();
