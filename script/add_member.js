/**
 * MIZAN - User Management Page
 * Redesigned UI with full CRUD, filters, search, pagination, and print.
 * Data key preserved: "mizan_members" (localStorage)
 */
(() => {
  "use strict";

  const STORAGE_KEY = "mizan_members";

  // ---- Permissions (kept in sync with existing project identifiers/labels) ----
  const PERMISSIONS = [
    "إضافة المستخدم",
    "إضافة عميل",
    "أنواع العملاء",
    "الموردين",
    "المحاكم",
    "الدوائر",
    "أنواع القضايا",
    "القضايا",
    "مواعيد الجلسات",
    "الوكالات",
    "مهام الموظفين العامة",
    "الالتزامات",
    "دفعات التحصيل",
    "دفعات السداد",
    "الإيرادات والمصروفات",
    "التقارير",
    "الصندوق",
    "أوقات المستخدمين",
  ];

  // ---- State ----
  let users = [];
  let state = {
    search: "",
    searchScope: "all",
    status: "all",
    userType: "all",
    sort: "newest",
    pageSize: 10,
    page: 1,
  };
  let editingId = null;
  let deleteId = null;
  let viewId = null;

  // ---- Elements ----
  const $ = (id) => document.getElementById(id);
  const q = (sel, ctx = document) => ctx.querySelector(sel);
  const qa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const usersTableBody = $("usersTableBody");
  const emptyState = $("emptyState");
  const usersCountInfo = $("usersCountInfo");
  const pageNumbers = $("pageNumbers");
  const pagePrev = $("pagePrev");
  const pageNext = $("pageNext");

  const searchInput = $("searchInput");
  const searchScope = $("searchScope");
  const filterStatus = $("filterStatus");
  const filterUserType = $("filterUserType");
  const filterSort = $("filterSort");
  const filterPageSize = $("filterPageSize");

  // Stats
  const statTotalUsers = $("statTotalUsers");
  const statAdminsManagers = $("statAdminsManagers");
  const statNewUsers = $("statNewUsers");

  // Modal (add/edit)
  const userModalOverlay = $("userModalOverlay");
  const userForm = $("userForm");
  const userIdInput = $("userId");
  const fullNameInput = $("fullName");
  const usernameInput = $("username");
  const jobTitleInput = $("jobTitleInput");
  const jobTitleValue = $("jobTitleValue");
  const jobDropdown = $("jobDropdown");
  const passwordInput = $("password");
  const togglePasswordBtn = $("togglePassword");
  const phoneInput = $("phone");
  const nationalIdInput = $("nationalId");
  const permissionsGrid = $("permissionsGrid");
  const permissionsCountNum = $("permissionsCountNum");
  const userModalTitle = $("userModalTitle");
  const userModalSubtitle = $("userModalSubtitle");
  const btnSaveUserLabel = $("btnSaveUserLabel");
  const passwordReq = $("passwordReq");
  const passwordHint = $("passwordHint");

  // View modal
  const viewModalOverlay = $("viewModalOverlay");
  const viewModalBody = $("viewModalBody");

  // Delete modal
  const deleteModalOverlay = $("deleteModalOverlay");
  const deleteUserName = $("deleteUserName");

  const toastEl = $("umToast");

  // ---- Utilities ----
  function uid() {
    return "usr_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeText(value) {
    return String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/\s+/g, " ");
  }

  function normalizeDigits(value) {
    const map = {
      "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9",
      "۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9"
    };
    return String(value ?? "").replace(/[٠-٩۰-۹]/g, (d) => map[d] || d);
  }

  function toAsciiDigits(str) {
    return normalizeDigits(String(str ?? ""));
  }

  function formatDate(value) {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    const day = d.getDate();
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    const pad = (n) => String(n).padStart(2, "0");
    return toAsciiDigits(`${pad(day)}/${pad(month)}/${year}`);
  }

  function formatDateLong(value) {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "long", day: "numeric" });
  }

  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "م";
    if (parts.length === 1) return parts[0].slice(0, 2);
    return parts[0].slice(0, 1) + parts[parts.length - 1].slice(0, 1);
  }

  function avatarColorClass(name) {
    const colors = ["um-avatar--blue", "um-avatar--teal", "um-avatar--indigo", "um-avatar--slate", "um-avatar--amber", "um-avatar--rose"];
    const str = String(name || "");
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = (hash + str.charCodeAt(i)) % colors.length;
    return colors[hash];
  }

  function showToast(message, type = "") {
    toastEl.textContent = message;
    toastEl.className = "um-toast is-show " + (type ? `is-${type}` : "");
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => {
      toastEl.classList.remove("is-show");
    }, 2800);
  }

  function debounce(fn, delay) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), delay);
    };
  }
  // ---- Storage ----
  function loadUsers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.map(normalizeUser).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  function saveUsers(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function normalizeUser(u, index) {
    if (!u || typeof u !== "object") return null;
    const fullName = String(u.fullName || u.name || "").trim();
    const username = String(u.username || "").trim();
    const jobTitle = String(u.jobTitle || u.jobPosition || u.role || "").trim();
    const email = String(u.email || "").trim();
    const phone = String(u.phone || "").trim();
    const nationalId = String(u.nationalId || u.national_id || "").trim();
    const permissions = Array.isArray(u.permissions) ? u.permissions.filter((p) => typeof p === "string") : [];
    const status = u.status === "inactive" ? "inactive" : "active";
    const createdAt = u.createdAt || u.created_at || new Date().toISOString();
    const updatedAt = u.updatedAt || u.updated_at || createdAt;
    const id = String(u.id || uid() + "_" + index);
    const password = typeof u.password === "string" ? u.password : (u.password || "");
    const role = String(u.role || deriveRoleFromJobTitle(jobTitle) || "مستخدم").trim();
    return {
      id,
      fullName,
      username,
      jobTitle,
      email,
      phone,
      nationalId,
      permissions,
      status,
      createdAt,
      updatedAt,
      password,
      role,
      avatar: u.avatar || "",
    };
  }

  function deriveRoleFromJobTitle(jobTitle) {
    const t = normalizeText(jobTitle);
    if (!t) return "مستخدم عادي";
    if (t.includes("مدير") || t.includes("manager")) return "مدير";
    if (t.includes("مشرف") || t.includes("supervisor")) return "مشرف";
    return "مستخدم عادي";
  }

  function getUserType(user) {
    // Prefer explicit role, then derive from job title
    const role = normalizeText(user.role);
    const job = normalizeText(user.jobTitle);
    if (role.includes("مدير") || job.includes("مدير")) return "مدير";
    if (role.includes("مشرف") || job.includes("مشرف")) return "مشرف";
    return "مستخدم عادي";
  }

  function isAdminOrManager(user) {
    const t = getUserType(user);
    return t === "مدير" || t === "مشرف";
  }

  function getDisplayRole(user) {
    return user.jobTitle || user.role || "—";
  }

  function getEmailForUser(user) {
    if (user.email) return user.email;
    if (user.username) {
      const safe = String(user.username).trim().toLowerCase().replace(/\s+/g, ".");
      return safe.includes("@") ? safe : `${safe}@mizan.local`;
    }
    return "—";
  }

  // ---- Derived / Filtering ----
  function getFilteredUsers() {
    const q = normalizeText(state.search);
    const qDigits = normalizeDigits(state.search).trim();

    let list = users.slice();

    // filter status
    if (state.status !== "all") {
      list = list.filter((u) => (u.status || "active") === state.status);
    }

    // filter type
    if (state.userType !== "all") {
      list = list.filter((u) => getUserType(u) === state.userType);
    }

    // search
    if (q || qDigits) {
      list = list.filter((u) => matchSearch(u, q, qDigits));
    }

    // sort
    list.sort((a, b) => {
      switch (state.sort) {
        case "oldest":
          return new Date(a.createdAt) - new Date(b.createdAt);
        case "name_asc":
          return String(a.fullName || "").localeCompare(String(b.fullName || ""), "ar", { sensitivity: "base" });
        case "name_desc":
          return String(b.fullName || "").localeCompare(String(a.fullName || ""), "ar", { sensitivity: "base" });
        case "newest":
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

    return list;
  }

  function matchSearch(user, qNorm, qDigits) {
    const scope = state.searchScope;
    const name = normalizeText(user.fullName);
    const username = normalizeText(user.username);
    const phone = normalizeDigits(user.phone);
    const nationalId = normalizeDigits(user.nationalId);
    const jobTitle = normalizeText(user.jobTitle);
    const email = normalizeText(user.email);

    const hasDigits = /\d/.test(qDigits);

    function matchText(field) {
      return qNorm && field.includes(qNorm);
    }
    function matchDigits(field) {
      return hasDigits && field && field.includes(qDigits);
    }

    const byName = matchText(name) || matchText(email);
    const byUsername = matchText(username) || matchText(email);
    const byPhone = matchDigits(phone);
    const byNid = matchDigits(nationalId);
    const byJob = matchText(jobTitle);

    switch (scope) {
      case "name": return byName;
      case "username": return byUsername;
      case "phone": return byPhone;
      case "nationalId": return byNid;
      case "jobTitle": return byJob;
      case "all":
      default:
        return byName || byUsername || byPhone || byNid || byJob;
    }
  }

  function getPageItems(list) {
    const total = list.length;
    const pageSize = state.pageSize === "all" ? total || 1 : Number(state.pageSize) || 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, state.page), totalPages);
    state.page = page;
    const start = (page - 1) * pageSize;
    const items = list.slice(start, start + pageSize);
    return { items, total, page, totalPages, pageSize, start };
  }
  // ---- Stats ----
  function renderStats() {
    const total = users.length;
    const adminsManagers = users.filter(isAdminOrManager).length;
    const now = Date.now();
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    const newUsers = users.filter((u) => {
      const t = new Date(u.createdAt).getTime();
      return !Number.isNaN(t) && (now - t) <= thirtyDays;
    }).length;

    statTotalUsers.textContent = toAsciiDigits(String(total));
    statAdminsManagers.textContent = toAsciiDigits(String(adminsManagers));
    statNewUsers.textContent = toAsciiDigits(String(newUsers));
  }

  // ---- Table Rendering ----
  function render() {
    renderStats();
    const filtered = getFilteredUsers();
    const { items, total, page, totalPages, pageSize, start } = getPageItems(filtered);

    usersTableBody.innerHTML = "";

    if (items.length === 0) {
      emptyState.hidden = false;
    } else {
      emptyState.hidden = true;
      const frag = document.createDocumentFragment();
      items.forEach((user) => frag.appendChild(renderUserRow(user)));
      usersTableBody.appendChild(frag);
    }

    // count info
    const from = total === 0 ? 0 : start + 1;
    const to = total === 0 ? 0 : start + items.length;
    usersCountInfo.textContent = `عرض ${toAsciiDigits(from)}–${toAsciiDigits(to)} من ${toAsciiDigits(total)} مستخدم`;

    renderPagination(page, totalPages);
  }

  function renderUserRow(user) {
    const tr = document.createElement("tr");
    tr.dataset.id = user.id;

    const name = escapeHTML(user.fullName || "—");
    const email = escapeHTML(getEmailForUser(user));
    const username = escapeHTML(user.username || "—");
    const jobTitle = escapeHTML(getDisplayRole(user));
    const permCount = Array.isArray(user.permissions) ? user.permissions.length : 0;
    const date = escapeHTML(formatDate(user.createdAt));
    const status = user.status === "inactive" ? "inactive" : "active";
    const statusLabel = status === "active" ? "نشط" : "غير نشط";
    const initials = escapeHTML(getInitials(user.fullName));
    const colorClass = avatarColorClass(user.fullName || user.username);

    const avatarInner = user.avatar
      ? `<img src="${escapeHTML(user.avatar)}" alt="" loading="lazy" />`
      : initials;

    tr.innerHTML = `
      <td>
        <div class="um-user-cell">
          <span class="um-avatar ${colorClass}" aria-hidden="true">${avatarInner}</span>
          <div class="um-user-info">
            <span class="um-user-name">${name}</span>
            <span class="um-user-email">${email}</span>
          </div>
        </div>
      </td>
      <td><span class="um-account-name" dir="ltr">${username}</span></td>
      <td><span class="um-job-title">${jobTitle}</span></td>
      <td class="um-td-center"><span class="um-perm-count">${toAsciiDigits(String(permCount))}</span></td>
      <td><span class="um-date" dir="ltr">${date}</span></td>
      <td>
        <span class="um-status ${status === "active" ? "um-status--active" : "um-status--inactive"}">
          <span class="um-status__dot" aria-hidden="true"></span>
          <span>${statusLabel}</span>
        </span>
      </td>
      <td>
        <div class="um-actions">
          <button type="button" class="um-action-btn" data-action="view" data-id="${escapeHTML(user.id)}" title="عرض التفاصيل" aria-label="عرض تفاصيل ${name}">
            <span class="material-symbols-outlined" aria-hidden="true">visibility</span>
          </button>
          <button type="button" class="um-action-btn um-action-btn--edit" data-action="edit" data-id="${escapeHTML(user.id)}" title="تعديل" aria-label="تعديل ${name}">
            <span class="material-symbols-outlined" aria-hidden="true">edit</span>
          </button>
          <button type="button" class="um-action-btn um-action-btn--delete" data-action="delete" data-id="${escapeHTML(user.id)}" title="حذف" aria-label="حذف ${name}">
            <span class="material-symbols-outlined" aria-hidden="true">delete</span>
          </button>
        </div>
      </td>
    `;

    return tr;
  }

  function renderPagination(page, totalPages) {
    pageNumbers.innerHTML = "";
    pagePrev.disabled = page <= 1;
    pageNext.disabled = page >= totalPages;

    const pages = buildPageList(page, totalPages);
    pages.forEach((p) => {
      if (p === "...") {
        const span = document.createElement("span");
        span.className = "um-page-ellipsis";
        span.textContent = "…";
        pageNumbers.appendChild(span);
        return;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "um-page-btn" + (p === page ? " is-active" : "");
      btn.textContent = toAsciiDigits(String(p));
      btn.setAttribute("aria-label", `الصفحة ${p}`);
      if (p === page) btn.setAttribute("aria-current", "page");
      btn.addEventListener("click", () => {
        state.page = p;
        render();
        scrollTableIntoView();
      });
      pageNumbers.appendChild(btn);
    });
  }

  function buildPageList(current, total) {
    if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
    const pages = [];
    const add = (x) => { if (pages[pages.length - 1] !== x) pages.push(x); };
    add(1);
    let start = Math.max(2, current - 1);
    let end = Math.min(total - 1, current + 1);
    if (current <= 2) end = 3;
    if (current >= total - 1) start = total - 2;
    if (start > 2) add("...");
    for (let i = start; i <= end; i++) add(i);
    if (end < total - 1) add("...");
    add(total);
    return pages;
  }

  function scrollTableIntoView() {
    const panel = document.querySelector(".um-panel");
    if (!panel) return;
    const top = panel.getBoundingClientRect().top;
    if (top < 90 || top > window.innerHeight - 200) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  // ---- Permissions UI ----
  function renderPermissions(selected = []) {
    const selectedSet = new Set(selected);
    permissionsGrid.innerHTML = "";
    PERMISSIONS.forEach((perm, idx) => {
      const id = `perm_${idx}`;
      const label = document.createElement("label");
      label.className = "um-perm";
      label.innerHTML = `
        <input type="checkbox" name="permissions" value="${escapeHTML(perm)}" ${selectedSet.has(perm) ? "checked" : ""} />
        <span class="um-perm__check" aria-hidden="true">
          <span class="material-symbols-outlined">check</span>
        </span>
        <span class="um-perm__label">${escapeHTML(perm)}</span>
      `;
      permissionsGrid.appendChild(label);
    });
    syncPermissionsCount();
  }

  function getSelectedPermissions() {
    return qa('input[name="permissions"]:checked', permissionsGrid).map((i) => i.value);
  }

  function setAllPermissions(checked) {
    qa('input[name="permissions"]', permissionsGrid).forEach((i) => { i.checked = checked; });
    syncPermissionsCount();
  }

  function syncPermissionsCount() {
    const count = getSelectedPermissions().length;
    permissionsCountNum.textContent = toAsciiDigits(String(count));
  }

  // ---- Job picker ----
  let jobOptions = [];
  let jobHighlightIndex = -1;

  function getJobOptions() {
    // Prefer MizanData active jobs
    try {
      if (window.MizanData && typeof window.MizanData.getActiveJobs === "function") {
        const jobs = window.MizanData.getActiveJobs() || [];
        if (jobs.length) return jobs.map((j) => ({ id: j.id, name: j.name }));
      }
      if (window.MizanData && Array.isArray(window.MizanData.PREDEFINED_JOBS)) {
        return window.MizanData.PREDEFINED_JOBS.map((name, i) => ({ id: String(i), name }));
      }
    } catch (_) {}
    // Fallback
    return [
      "مدير المكتب","سكرتير مؤسس","مسؤول قانوني","محامي","محامي استئناف","محامي نقض",
      "محامي حر عامين","باحث قانوني","مساعد قانوني","سكرتير قانوني","مسؤول القضايا",
      "مندوب محاكم","مدير إداري","سكرتير إداري","موظف استقبال","مسؤول خدمة العملاء",
      "محاسب","أمين خزينة","مسؤول موارد بشرية","مسؤول تسويق","مسؤول تكنولوجيا المعلومات",
      "مسؤول تحصيل","مدخل بيانات","سائق","عامل خدمات"
    ].map((name, i) => ({ id: String(i), name }));
  }

  function refreshJobOptions() {
    jobOptions = getJobOptions();
  }

  function renderJobDropdown(filterText = "") {
    const q = normalizeText(filterText);
    const filtered = jobOptions.filter((o) => !q || normalizeText(o.name).includes(q));
    jobDropdown.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "um-job-empty";
      empty.textContent = "لا توجد نتائج مطابقة";
      jobDropdown.appendChild(empty);
      return;
    }

    const current = jobTitleValue.value;
    filtered.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "um-job-option" + (opt.name === current ? " is-selected" : "");
      btn.dataset.value = opt.name;
      btn.dataset.index = String(idx);
      btn.setAttribute("role", "option");
      btn.innerHTML = `
        <span class="material-symbols-outlined um-job-option__icon" aria-hidden="true">work_outline</span>
        <span>${escapeHTML(opt.name)}</span>
      `;
      btn.addEventListener("mousedown", (e) => {
        // mousedown so it fires before input blur
        e.preventDefault();
        selectJob(opt.name);
      });
      jobDropdown.appendChild(btn);
    });
    jobHighlightIndex = -1;
  }

  function openJobDropdown() {
    refreshJobOptions();
    renderJobDropdown(jobTitleInput.value);
    jobDropdown.classList.add("is-open");
    jobTitleInput.setAttribute("aria-expanded", "true");
  }

  function closeJobDropdown() {
    jobDropdown.classList.remove("is-open");
    jobTitleInput.setAttribute("aria-expanded", "false");
    jobHighlightIndex = -1;
  }

  function selectJob(name) {
    jobTitleInput.value = name;
    jobTitleValue.value = name;
    closeJobDropdown();
    clearFieldError("errJobTitle");
    jobTitleInput.classList.remove("has-error");
  }

  function syncJobValueFromInput() {
    // If typed value matches an option exactly (normalized), accept it; else keep as typed but mark on validate
    const typed = jobTitleInput.value.trim();
    const match = jobOptions.find((o) => normalizeText(o.name) === normalizeText(typed));
    if (match) {
      jobTitleValue.value = match.name;
      jobTitleInput.value = match.name;
    } else {
      jobTitleValue.value = typed; // allow custom? better allow typed value but validate non-empty
    }
  }
  // ---- Modal helpers ----
  function openOverlay(overlay) {
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("um-modal-open");
  }

  function closeOverlay(overlay) {
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    // only remove body lock if no other overlay is open
    if (!q(".um-modal-overlay.is-open")) {
      document.body.classList.remove("um-modal-open");
    }
  }

  function closeAllModals() {
    [userModalOverlay, viewModalOverlay, deleteModalOverlay].forEach((o) => {
      o.classList.remove("is-open");
      o.setAttribute("aria-hidden", "true");
    });
    document.body.classList.remove("um-modal-open");
    editingId = null;
    viewId = null;
    deleteId = null;
  }

  // ---- Add / Edit Modal ----
  function openAddModal() {
    editingId = null;
    userForm.reset();
    userIdInput.value = "";
    jobTitleInput.value = "";
    jobTitleValue.value = "";
    clearAllErrors();
    renderPermissions([]);
    setStatusValue("active");

    userModalTitle.textContent = "إضافة مستخدم جديد";
    userModalSubtitle.textContent = "أدخل بيانات المستخدم الجديد في الحقول التالية.";
    btnSaveUserLabel.textContent = "حفظ البيانات";
    passwordReq.style.display = "";
    passwordHint.textContent = "يجب ألا تقل كلمة المرور عن 6 أحرف.";
    passwordInput.required = true;
    passwordInput.placeholder = "••••••";
    passwordInput.value = "";

    $("statusFieldWrap").style.display = "none"; // hide status on add (default active)

    openOverlay(userModalOverlay);
    closeJobDropdown();
    window.setTimeout(() => fullNameInput.focus(), 60);
  }

  function openEditModal(userId) {
    const user = users.find((u) => u.id === userId);
    if (!user) {
      showToast("تعذر العثور على المستخدم.", "error");
      return;
    }
    editingId = user.id;
    clearAllErrors();
    userForm.reset();

    userIdInput.value = user.id;
    fullNameInput.value = user.fullName || "";
    usernameInput.value = user.username || "";
    jobTitleInput.value = user.jobTitle || "";
    jobTitleValue.value = user.jobTitle || "";
    phoneInput.value = user.phone || "";
    nationalIdInput.value = user.nationalId || "";
    passwordInput.value = ""; // don't show existing password
    passwordInput.required = false;
    passwordReq.style.display = "none";
    passwordHint.textContent = "اترك الحقل فارغاً للاحتفاظ بكلمة المرور الحالية (6 أحرف على الأقل عند التغيير).";

    setStatusValue(user.status || "active");
    $("statusFieldWrap").style.display = "";

    renderPermissions(user.permissions || []);

    userModalTitle.textContent = "تعديل بيانات المستخدم";
    userModalSubtitle.textContent = "قم بتحديث بيانات المستخدم والصلاحيات ثم احفظ التغييرات.";
    btnSaveUserLabel.textContent = "حفظ التعديلات";

    openOverlay(userModalOverlay);
    closeJobDropdown();
    window.setTimeout(() => fullNameInput.focus(), 60);
  }

  function closeUserModal() {
    closeOverlay(userModalOverlay);
    editingId = null;
    userForm.reset();
    clearAllErrors();
    closeJobDropdown();
  }

  function setStatusValue(value) {
    const v = value === "inactive" ? "inactive" : "active";
    const radios = qa('input[name="userStatus"]', userForm);
    radios.forEach((r) => { r.checked = r.value === v; });
  }
  function getStatusValue() {
    const checked = q('input[name="userStatus"]:checked', userForm);
    return checked ? checked.value : "active";
  }

  // ---- Validation ----
  function clearFieldError(id) {
    const el = $(id);
    if (el) el.textContent = "";
  }
  function setFieldError(id, msg) {
    const el = $(id);
    if (el) el.textContent = msg;
  }
  function clearAllErrors() {
    ["errFullName","errUsername","errJobTitle","errPassword","errPermissions"].forEach(clearFieldError);
    qa(".um-input.has-error", userForm).forEach((i) => i.classList.remove("has-error"));
  }

  function validateForm() {
    clearAllErrors();
    let ok = true;

    const fullName = fullNameInput.value.trim();
    const username = usernameInput.value.trim();
    const jobTitle = (jobTitleValue.value || jobTitleInput.value).trim();
    const password = passwordInput.value;
    const isEdit = !!editingId;

    if (!fullName) {
      setFieldError("errFullName", "الاسم الكامل مطلوب.");
      fullNameInput.classList.add("has-error");
      ok = false;
    } else if (fullName.length < 3) {
      setFieldError("errFullName", "يرجى إدخال الاسم الكامل بشكل صحيح.");
      fullNameInput.classList.add("has-error");
      ok = false;
    }

    if (!username) {
      setFieldError("errUsername", "اسم المستخدم مطلوب.");
      usernameInput.classList.add("has-error");
      ok = false;
    } else if (username.length < 3) {
      setFieldError("errUsername", "اسم المستخدم يجب ألا يقل عن 3 أحرف.");
      usernameInput.classList.add("has-error");
      ok = false;
    } else {
      const usernameNorm = normalizeText(username);
      const exists = users.some((u) => normalizeText(u.username) === usernameNorm && u.id !== editingId);
      if (exists) {
        setFieldError("errUsername", "اسم المستخدم مستخدم بالفعل. يرجى اختيار اسم آخر.");
        usernameInput.classList.add("has-error");
        ok = false;
      }
    }

    if (!jobTitle) {
      setFieldError("errJobTitle", "يرجى اختيار المسمى الوظيفي.");
      jobTitleInput.classList.add("has-error");
      ok = false;
    }

    if (!isEdit) {
      if (!password) {
        setFieldError("errPassword", "كلمة المرور مطلوبة.");
        passwordInput.classList.add("has-error");
        ok = false;
      } else if (password.length < 6) {
        setFieldError("errPassword", "يجب ألا تقل كلمة المرور عن 6 أحرف.");
        passwordInput.classList.add("has-error");
        ok = false;
      }
    } else {
      if (password && password.length < 6) {
        setFieldError("errPassword", "يجب ألا تقل كلمة المرور عن 6 أحرف.");
        passwordInput.classList.add("has-error");
        ok = false;
      }
    }

    // Permissions: allow zero? better require at least 1 to match previous behavior
    const perms = getSelectedPermissions();
    if (perms.length === 0) {
      setFieldError("errPermissions", "يرجى اختيار صلاحية واحدة على الأقل.");
      ok = false;
    }

    return ok;
  }
  // ---- Save (create/update) ----
  function handleSave(e) {
    e.preventDefault();
    syncJobValueFromInput();
    if (!validateForm()) {
      // scroll to first error
      const firstErr = q(".um-field__error:not(:empty)", userForm);
      if (firstErr) firstErr.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const fullName = fullNameInput.value.trim();
    const username = usernameInput.value.trim();
    const jobTitle = (jobTitleValue.value || jobTitleInput.value).trim();
    const phone = phoneInput.value.trim();
    const nationalId = nationalIdInput.value.trim();
    const permissions = getSelectedPermissions();
    const password = passwordInput.value;
    const status = editingId ? getStatusValue() : "active";
    const now = new Date().toISOString();

    if (editingId) {
      const idx = users.findIndex((u) => u.id === editingId);
      if (idx === -1) {
        showToast("تعذر العثور على المستخدم.", "error");
        return;
      }
      const existing = users[idx];
      const updated = {
        ...existing,
        fullName,
        name: fullName,
        username,
        jobTitle,
        jobPosition: jobTitle,
        phone,
        nationalId,
        permissions,
        status,
        role: deriveRoleFromJobTitle(jobTitle),
        updatedAt: now,
      };
      if (password) updated.password = password; // keep existing if empty
      // preserve existing id/createdAt/avatar/email
      users[idx] = normalizeUser(updated, idx);
      saveUsers(users);
      render();
      closeUserModal();
      showToast("تم تحديث بيانات المستخدم بنجاح.", "success");
    } else {
      const newUser = normalizeUser({
        id: uid(),
        fullName,
        name: fullName,
        username,
        jobTitle,
        jobPosition: jobTitle,
        phone,
        nationalId,
        permissions,
        status: "active",
        role: deriveRoleFromJobTitle(jobTitle),
        createdAt: now,
        updatedAt: now,
        password: password,
        email: "",
        avatar: "",
      }, users.length);

      users.unshift(newUser);
      saveUsers(users);
      state.page = 1;
      render();
      closeUserModal();
      showToast("تمت إضافة المستخدم بنجاح.", "success");
    }
  }

  // ---- View Modal ----
  function openViewModal(userId) {
    const user = users.find((u) => u.id === userId);
    if (!user) {
      showToast("تعذر العثور على المستخدم.", "error");
      return;
    }
    viewId = user.id;
    const initials = escapeHTML(getInitials(user.fullName));
    const colorClass = avatarColorClass(user.fullName || user.username);
    const avatarInner = user.avatar
      ? `<img src="${escapeHTML(user.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />`
      : initials;
    const status = user.status === "inactive" ? "inactive" : "active";
    const statusLabel = status === "active" ? "نشط" : "غير نشط";
    const perms = Array.isArray(user.permissions) ? user.permissions : [];

    viewModalBody.innerHTML = `
      <div class="um-view-header">
        <div class="um-view-header__avatar ${colorClass}">${avatarInner}</div>
        <div>
          <h3 class="um-view-header__name">${escapeHTML(user.fullName || "—")}</h3>
          <p class="um-view-header__meta">${escapeHTML(getEmailForUser(user))}</p>
        </div>
      </div>

      <div class="um-view-grid">
        <div class="um-view-item">
          <span class="um-view-item__label">اسم الحساب</span>
          <span class="um-view-item__value" dir="ltr">${escapeHTML(user.username || "—")}</span>
        </div>
        <div class="um-view-item">
          <span class="um-view-item__label">المسمى الوظيفي</span>
          <span class="um-view-item__value">${escapeHTML(getDisplayRole(user))}</span>
        </div>
        <div class="um-view-item">
          <span class="um-view-item__label">رقم الهاتف</span>
          <span class="um-view-item__value" dir="ltr">${escapeHTML(user.phone || "—")}</span>
        </div>
        <div class="um-view-item">
          <span class="um-view-item__label">الرقم القومي</span>
          <span class="um-view-item__value" dir="ltr">${escapeHTML(user.nationalId || "—")}</span>
        </div>
        <div class="um-view-item">
          <span class="um-view-item__label">تاريخ التسجيل</span>
          <span class="um-view-item__value">${escapeHTML(formatDateLong(user.createdAt))}</span>
        </div>
        <div class="um-view-item">
          <span class="um-view-item__label">الحالة</span>
          <span class="um-view-item__value">
            <span class="um-status ${status === "active" ? "um-status--active" : "um-status--inactive"}">
              <span class="um-status__dot" aria-hidden="true"></span>
              <span>${statusLabel}</span>
            </span>
          </span>
        </div>
      </div>

      <h4 class="um-view-perms-title">الصلاحيات (${toAsciiDigits(String(perms.length))})</h4>
      ${perms.length
        ? `<div class="um-view-perms">${perms.map((p) => `<span class="um-view-perm-tag">${escapeHTML(p)}</span>`).join("")}</div>`
        : `<p class="um-view-perm-empty">لا توجد صلاحيات محددة لهذا المستخدم.</p>`}
    `;

    openOverlay(viewModalOverlay);
  }

  function closeViewModal() {
    closeOverlay(viewModalOverlay);
    viewId = null;
  }

  // ---- Delete ----
  function openDeleteModal(userId) {
    const user = users.find((u) => u.id === userId);
    if (!user) {
      showToast("تعذر العثور على المستخدم.", "error");
      return;
    }
    deleteId = user.id;
    deleteUserName.textContent = user.fullName || user.username || "هذا المستخدم";
    openOverlay(deleteModalOverlay);
  }

  function closeDeleteModal() {
    closeOverlay(deleteModalOverlay);
    deleteId = null;
  }

  function confirmDelete() {
    if (!deleteId) return;
    const idx = users.findIndex((u) => u.id === deleteId);
    if (idx === -1) {
      closeDeleteModal();
      showToast("تعذر العثور على المستخدم.", "error");
      return;
    }
    const name = users[idx].fullName || "المستخدم";
    users.splice(idx, 1);
    saveUsers(users);
    // adjust page if needed
    const filtered = getFilteredUsers();
    const pageSize = state.pageSize === "all" ? filtered.length || 1 : Number(state.pageSize) || 10;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (state.page > totalPages) state.page = totalPages;
    render();
    closeDeleteModal();
    showToast(`تم حذف ${name} بنجاح.`, "success");
  }

  // ---- Print ----
  function printUsersReport() {
    const filtered = getFilteredUsers();
    const now = new Date();
    const dateStr = now.toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "long", day: "numeric" });
    const timeStr = now.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "2-digit", minute: "2-digit" });

    const rows = filtered.map((u, i) => {
      const statusLabel = u.status === "inactive" ? "غير نشط" : "نشط";
      const perms = Array.isArray(u.permissions) ? u.permissions.length : 0;
      return `
        <tr>
          <td style="padding:8px 10px;border:1px solid #e3e8ef;text-align:center;">${toAsciiDigits(i + 1)}</td>
          <td style="padding:8px 10px;border:1px solid #e3e8ef;">${escapeHTML(u.fullName || "—")}</td>
          <td style="padding:8px 10px;border:1px solid #e3e8ef;direction:ltr;text-align:right;">${escapeHTML(u.username || "—")}</td>
          <td style="padding:8px 10px;border:1px solid #e3e8ef;">${escapeHTML(getDisplayRole(u))}</td>
          <td style="padding:8px 10px;border:1px solid #e3e8ef;text-align:center;">${toAsciiDigits(perms)}</td>
          <td style="padding:8px 10px;border:1px solid #e3e8ef;direction:ltr;text-align:right;">${escapeHTML(formatDate(u.createdAt))}</td>
          <td style="padding:8px 10px;border:1px solid #e3e8ef;text-align:center;">${statusLabel}</td>
        </tr>`;
    }).join("");

    const printArea = $("printArea");
    printArea.innerHTML = `
      <div style="font-family:'Cairo',Tahoma,Arial,sans-serif;direction:rtl;color:#1f2f4a;padding:10px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:18px;padding-bottom:14px;border-bottom:2px solid #203f82;">
          <div>
            <h1 style="margin:0;font-size:24px;color:#203f82;font-weight:800;">تقرير المستخدمين - MIZAN</h1>
            <p style="margin:6px 0 0;font-size:13px;color:#6b7c91;">تاريخ الطباعة: ${escapeHTML(dateStr)} - ${escapeHTML(timeStr)}</p>
            <p style="margin:4px 0 0;font-size:13px;color:#6b7c91;">عدد النتائج: ${toAsciiDigits(filtered.length)}</p>
          </div>
          <div style="text-align:left;font-size:12px;color:#6b7c91;">
            <div style="font-weight:800;color:#203f82;font-size:18px;">MIZAN</div>
            <div>إدارة المستخدمين</div>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#f3f6fb;color:#203f82;">
              <th style="padding:10px;border:1px solid #dbe3ef;text-align:center;width:50px;">#</th>
              <th style="padding:10px;border:1px solid #dbe3ef;text-align:right;">اسم المستخدم</th>
              <th style="padding:10px;border:1px solid #dbe3ef;text-align:right;">اسم الحساب</th>
              <th style="padding:10px;border:1px solid #dbe3ef;text-align:right;">المسمى الوظيفي</th>
              <th style="padding:10px;border:1px solid #dbe3ef;text-align:center;">الصلاحيات</th>
              <th style="padding:10px;border:1px solid #dbe3ef;text-align:right;">تاريخ التسجيل</th>
              <th style="padding:10px;border:1px solid #dbe3ef;text-align:center;">الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${rows || `<tr><td colspan="7" style="padding:18px;border:1px solid #e3e8ef;text-align:center;color:#7b8a9d;">لا توجد بيانات للعرض</td></tr>`}
          </tbody>
        </table>
        <div style="margin-top:16px;font-size:11px;color:#8a97a8;text-align:left;">
          تم إنشاء هذا التقرير من نظام MIZAN
        </div>
      </div>
    `;

    // Use a dedicated print window for clean output
    const win = window.open("", "_blank", "width=1024,height=768");
    if (!win) {
      // fallback: window.print (CSS @media print handles layout)
      window.print();
      return;
    }
    win.document.open();
    win.document.write(`
      <!doctype html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>تقرير المستخدمين - MIZAN</title>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
        <style>
          body { margin: 24px; font-family: 'Cairo', Tahoma, Arial, sans-serif; direction: rtl; color: #1f2f4a; }
          @media print { body { margin: 10mm; } }
        </style>
      </head>
      <body>${printArea.innerHTML}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    // wait for font/layout
    setTimeout(() => {
      win.print();
      win.close();
    }, 400);
  }

  // ---- Events ----
  function bindEvents() {
    // Add user
    $("btnOpenAddUser").addEventListener("click", openAddModal);

    // Modal close
    $("btnCloseModal").addEventListener("click", closeUserModal);
    $("btnCancelModal").addEventListener("click", closeUserModal);
    userModalOverlay.addEventListener("click", (e) => {
      if (e.target === userModalOverlay) closeUserModal();
    });

    // View modal
    $("btnCloseViewModal").addEventListener("click", closeViewModal);
    $("btnCloseViewModal2").addEventListener("click", closeViewModal);
    $("btnEditFromView").addEventListener("click", () => {
      const id = viewId;
      closeViewModal();
      if (id) openEditModal(id);
    });
    viewModalOverlay.addEventListener("click", (e) => {
      if (e.target === viewModalOverlay) closeViewModal();
    });

    // Delete modal
    $("btnCloseDeleteModal").addEventListener("click", closeDeleteModal);
    $("btnCancelDelete").addEventListener("click", closeDeleteModal);
    $("btnConfirmDelete").addEventListener("click", confirmDelete);
    deleteModalOverlay.addEventListener("click", (e) => {
      if (e.target === deleteModalOverlay) closeDeleteModal();
    });

    // Escape closes topmost modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (deleteModalOverlay.classList.contains("is-open")) { closeDeleteModal(); return; }
        if (viewModalOverlay.classList.contains("is-open")) { closeViewModal(); return; }
        if (userModalOverlay.classList.contains("is-open")) { closeUserModal(); return; }
      }
      // Ctrl/Cmd+K focuses search
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT" && !userModalOverlay.classList.contains("is-open")) {
          e.preventDefault();
          searchInput.focus();
        }
      }
    });

    // Form submit
    userForm.addEventListener("submit", handleSave);

    // Live field validation cleanup
    fullNameInput.addEventListener("input", () => { fullNameInput.classList.remove("has-error"); clearFieldError("errFullName"); });
    usernameInput.addEventListener("input", () => { usernameInput.classList.remove("has-error"); clearFieldError("errUsername"); });
    passwordInput.addEventListener("input", () => { passwordInput.classList.remove("has-error"); clearFieldError("errPassword"); });

    // Password toggle
    togglePasswordBtn.addEventListener("click", () => {
      const show = passwordInput.type === "password";
      passwordInput.type = show ? "text" : "password";
      togglePasswordBtn.setAttribute("aria-pressed", String(show));
      togglePasswordBtn.setAttribute("aria-label", show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
      const icon = togglePasswordBtn.querySelector(".material-symbols-outlined");
      if (icon) icon.textContent = show ? "visibility" : "visibility_off";
    });

    // Permissions
    permissionsGrid.addEventListener("change", (e) => {
      if (e.target && e.target.name === "permissions") {
        syncPermissionsCount();
        clearFieldError("errPermissions");
      }
    });
    $("btnSelectAllPerms").addEventListener("click", () => { setAllPermissions(true); clearFieldError("errPermissions"); });
    $("btnClearPerms").addEventListener("click", () => { setAllPermissions(false); });

    // Job picker
    jobTitleInput.addEventListener("focus", openJobDropdown);
    jobTitleInput.addEventListener("click", openJobDropdown);
    jobTitleInput.addEventListener("input", () => {
      jobTitleValue.value = "";
      clearFieldError("errJobTitle");
      jobTitleInput.classList.remove("has-error");
      renderJobDropdown(jobTitleInput.value);
      jobDropdown.classList.add("is-open");
      jobTitleInput.setAttribute("aria-expanded", "true");
    });
    jobTitleInput.addEventListener("blur", () => {
      window.setTimeout(() => {
        if (!jobDropdown.contains(document.activeElement)) {
          syncJobValueFromInput();
          closeJobDropdown();
        }
      }, 140);
    });
    jobTitleInput.addEventListener("keydown", (e) => {
      const options = qa(".um-job-option", jobDropdown);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!jobDropdown.classList.contains("is-open")) { openJobDropdown(); return; }
        jobHighlightIndex = Math.min(options.length - 1, jobHighlightIndex + 1);
        updateJobHighlight(options);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        jobHighlightIndex = Math.max(0, jobHighlightIndex - 1);
        updateJobHighlight(options);
      } else if (e.key === "Enter") {
        if (jobDropdown.classList.contains("is-open") && jobHighlightIndex >= 0 && options[jobHighlightIndex]) {
          e.preventDefault();
          options[jobHighlightIndex].dispatchEvent(new MouseEvent("mousedown"));
        }
      } else if (e.key === "Escape") {
        closeJobDropdown();
      }
    });

    // Close job dropdown when clicking outside picker
    document.addEventListener("click", (e) => {
      const picker = $("jobPicker");
      if (picker && !picker.contains(e.target)) closeJobDropdown();
    });

    // Filters
    filterStatus.addEventListener("change", () => { state.status = filterStatus.value; state.page = 1; render(); });
    filterUserType.addEventListener("change", () => { state.userType = filterUserType.value; state.page = 1; render(); });
    filterSort.addEventListener("change", () => { state.sort = filterSort.value; state.page = 1; render(); });
    filterPageSize.addEventListener("change", () => {
      const v = filterPageSize.value;
      state.pageSize = v === "all" ? "all" : Number(v);
      state.page = 1;
      render();
    });

    // Search
    searchInput.addEventListener("input", debounce(() => {
      state.search = searchInput.value;
      state.page = 1;
      render();
    }, 180));
    searchScope.addEventListener("change", () => { state.searchScope = searchScope.value; state.page = 1; render(); });

    // Table actions (delegation)
    usersTableBody.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      const action = btn.getAttribute("data-action");
      if (!id) return;
      if (action === "view") openViewModal(id);
      if (action === "edit") openEditModal(id);
      if (action === "delete") openDeleteModal(id);
    });

    // Pagination nav
    pagePrev.addEventListener("click", () => { if (state.page > 1) { state.page -= 1; render(); scrollTableIntoView(); } });
    pageNext.addEventListener("click", () => {
      const filtered = getFilteredUsers();
      const pageSize = state.pageSize === "all" ? filtered.length || 1 : Number(state.pageSize) || 10;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (state.page < totalPages) { state.page += 1; render(); scrollTableIntoView(); }
    });

    // Print
    $("btnPrintUsers").addEventListener("click", printUsersReport);

    // Reset filters
    $("btnResetFilters").addEventListener("click", resetFilters);
  }

  function updateJobHighlight(options) {
    options.forEach((opt, i) => {
      opt.classList.toggle("is-highlighted", i === jobHighlightIndex);
      if (i === jobHighlightIndex) opt.scrollIntoView({ block: "nearest" });
    });
  }

  function resetFilters() {
    state.search = "";
    state.searchScope = "all";
    state.status = "all";
    state.userType = "all";
    state.sort = "newest";
    state.pageSize = 10;
    state.page = 1;

    searchInput.value = "";
    searchScope.value = "all";
    filterStatus.value = "all";
    filterUserType.value = "all";
    filterSort.value = "newest";
    filterPageSize.value = "10";
    render();
  }

  // ---- Init ----
  function init() {
    users = loadUsers();
    renderPermissions([]);
    refreshJobOptions();
    bindEvents();
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
