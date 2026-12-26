"use strict";

/* =========================================================
   MIZAN - CLIENT MANAGEMENT
   إضافة / تعديل / حذف / بحث / فلترة / حفظ العملاء
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  /* =========================
     1. SETTINGS
  ========================= */

  const STORAGE_KEY = "members";
  const DEFAULT_PAGE_SIZE = 10;
  const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

  let members = [];
  let currentPage = 1;
  let pageSize = DEFAULT_PAGE_SIZE;
  let editingMemberId = null;
  let selectedImage = "";
  let linkedClientsSearch = "";
  let recentClientsSearch = "";
  let detailReturnFocus = null;

  /* =========================
     2. DOM ELEMENTS
  ========================= */

  const elements = {
    addButton: document.getElementById("addClientButton"),

    totalUsers: document.getElementById("totalUsers"),
    activeUsers: document.getElementById("activeUsers"),
    clientsWithCases: document.getElementById("clientsWithCases"),
    newClients: document.getElementById("newClients"),

    membersTable: document.getElementById("membersTable"),
    membersCards: document.getElementById("membersCards"),

    searchInput: document.getElementById("searchInput"),
    statusFilter: document.getElementById("statusFilter"),
    sortFilter: document.getElementById("sortFilter"),
    pageSize: document.getElementById("pageSize"),
    printReportBtn: document.getElementById("printReportBtn"),
    printGeneratedAt: document.getElementById("printGeneratedAt"),
    printResultCount: document.getElementById("printResultCount"),
    printTotalCount: document.getElementById("printTotalCount"),
    printFilterSummary: document.getElementById("printFilterSummary"),

    resultsSummary: document.getElementById("resultsSummary"),
    previousPage: document.getElementById("previousPage"),
    nextPage: document.getElementById("nextPage"),
    pageIndicator: document.getElementById("pageIndicator"),

    overlay: document.getElementById("clientOverlay"),
    detailsModal: document.getElementById("clientDetailsModal"),
    detailsOverlay: document.getElementById("clientDetailsOverlay"),
    detailsBody: document.getElementById("clientDetailsBody"),
    closeDetails: document.getElementById("closeClientDetails"),
    closeDetailsBtn: document.getElementById("closeClientDetailsBtn"),
    detailsCasesLink: document.getElementById("clientDetailsCasesLink"),
    linkedClientsList: document.getElementById("linkedClientsList"),
    recentClientsList: document.getElementById("recentClientsList"),
    linkedClientsCount: document.getElementById("linkedClientsCount"),
    recentClientsCount: document.getElementById("recentClientsCount"),
    linkedClientsSearchInput: document.getElementById(
      "linkedClientsSearchInput",
    ),
    recentClientsSearchInput: document.getElementById(
      "recentClientsSearchInput",
    ),
    linkedClientsSearchClear: document.getElementById(
      "linkedClientsSearchClear",
    ),
    recentClientsSearchClear: document.getElementById(
      "recentClientsSearchClear",
    ),
    modal: document.getElementById("clientModal"),
    closeModal: document.getElementById("closeClientModal"),
    cancelModal: document.getElementById("cancelClientModal"),

    form: document.getElementById("memberForm"),
    formTitle: document.getElementById("memberModalTitle"),
    submitButton: document.getElementById("memberSubmitBtn"),

    name: document.getElementById("name"),
    jobId: document.getElementById("jobId"),
    mobile: document.getElementById("mobile"),
    nationalId: document.getElementById("nationalId"),
    nationality: document.getElementById("nationality"),
    address: document.getElementById("address"),
    altPhone: document.getElementById("altPhone"),
    email: document.getElementById("email"),
    clientType: document.getElementById("clientType"),
    notes: document.getElementById("notes"),
    registrationDate: document.getElementById("registrationDate"),
    clientTypeFilter: document.getElementById("clientTypeFilter"),

    imageInput: document.getElementById("image"),
    imagePreview: document.getElementById("imagePreview"),

    activeField: document.getElementById("activeField"),
    clientActive: document.getElementById("clientActive"),
  };

  /* =========================
     3. CHECK REQUIRED ELEMENTS
  ========================= */

  const requiredElements = [
    "addButton",
    "membersTable",
    "searchInput",
    "statusFilter",
    "sortFilter",
    "form",
    "overlay",
    "modal",
    "submitButton",
    "name",
    "jobId",
    "mobile",
    "nationalId",
    "nationality",
  ];

  const missingElements = requiredElements.filter((key) => !elements[key]);

  if (missingElements.length) {
    console.error("MIZAN: Missing HTML elements:", missingElements);

    return;
  }

  /* =========================
     4. HELPERS
  ========================= */

  function generateId() {
    if (window.crypto?.randomUUID) {
      return window.crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };

      return entities[character];
    });
  }

  function normalizeText(value = "") {
    return String(value).trim().toLowerCase();
  }

  function safeImageSource(source) {
    if (
      typeof source === "string" &&
      /^data:image\/(png|jpeg|webp|gif);base64,/i.test(source)
    ) {
      return source;
    }

    if (typeof source === "string" && /^https:\/\//i.test(source)) {
      return source;
    }

    return "../pic/images.png";
  }

  function showToast(message, type = "success") {
    let toast = document.getElementById("clientToast");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "clientToast";

      Object.assign(toast.style, {
        position: "fixed",
        bottom: "25px",
        right: "25px",
        zIndex: "99999",
        padding: "14px 22px",
        borderRadius: "12px",
        color: "#fff",
        fontFamily: "Cairo, sans-serif",
        fontSize: "14px",
        fontWeight: "700",
        boxShadow: "0 8px 25px rgba(0,0,0,.15)",
        opacity: "0",
        transform: "translateY(15px)",
        transition: "all .25s ease",
        maxWidth: "calc(100% - 40px)",
      });

      document.body.appendChild(toast);
    }

    toast.style.background = type === "error" ? "#dc3545" : "#198754";

    toast.textContent = message;
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(15px)";
    }, 3000);
  }

  function formatDate(date) {
    try {
      const formatted = new Date(date).toLocaleDateString("ar-EG");
      return window.MizanNumbers
        ? window.MizanNumbers.toEnglishNumbers(formatted)
        : formatted;
    } catch {
      return "";
    }
  }

  /* =========================
     5. LOCAL STORAGE
  ========================= */

  function getJobDisplayName(member) {
    if (!member) return "";
    if (member.jobId && window.MizanData?.getJobById) {
      const job = window.MizanData.getJobById(member.jobId);
      if (job) return job.name;
    }
    return member.occupation || member.job || "";
  }

  function migrateMemberJob(member) {
    const next = { ...member };
    next.occupation = next.occupation || next.job || "";
    if (!next.jobId && next.occupation && window.MizanData?.getJobByName) {
      const match = window.MizanData.getJobByName(next.occupation);
      if (match) {
        next.jobId = match.id;
        next.occupation = match.name;
      }
    }
    return next;
  }

  function loadMembers() {
    try {
      window.MizanData?.ensureSeedJobs?.();
      const storedData = localStorage.getItem(STORAGE_KEY);

      if (!storedData) {
        members = [];
        return;
      }

      const parsedData = JSON.parse(storedData);

      members = Array.isArray(parsedData)
        ? parsedData.map((member) =>
            migrateMemberJob({
              id: member.id || generateId(),
              name: member.name || "",
              jobId: member.jobId || "",
              occupation: member.occupation || member.job || "",
              mobile: member.mobile || "",
              altPhone: member.altPhone || member.secondaryPhone || "",
              email: member.email || "",
              clientType: member.clientType || "individual",
              notes: member.notes || "",
              registrationDate:
                member.registrationDate ||
                (member.createdAt ? String(member.createdAt).slice(0, 10) : ""),
              nationalId: member.nationalId || "",
              nationality: member.nationality || "",
              address: member.address || "",
              image: member.image || "",
              active: typeof member.active === "boolean" ? member.active : true,
              createdAt: member.createdAt || new Date().toISOString(),
              updatedAt:
                member.updatedAt ||
                member.createdAt ||
                new Date().toISOString(),
            }),
          )
        : [];
    } catch (error) {
      console.error("Error loading clients:", error);

      members = [];

      showToast("تعذر قراءة بيانات العملاء المحفوظة.", "error");
    }
  }

  function saveMembers() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(members));

      try {
        window.dispatchEvent(
          new CustomEvent("mizan:data-changed", {
            detail: { key: STORAGE_KEY },
          }),
        );
      } catch {}
      return true;
    } catch (error) {
      console.error("Error saving clients:", error);

      if (
        error.name === "QuotaExceededError" ||
        error.name === "NS_ERROR_DOM_QUOTA_REACHED"
      ) {
        showToast("مساحة التخزين ممتلئة. حاول استخدام صورة أصغر.", "error");
      } else {
        showToast("حدث خطأ أثناء حفظ بيانات العميل.", "error");
      }

      return false;
    }
  }

  /* =========================
     6. MODAL
  ========================= */

  function populateJobDropdown(selectedJobId = "") {
    if (!elements.jobId) return;
    window.MizanData?.populateJobsSelect?.(elements.jobId, {
      includePlaceholder: true,
      placeholder: "اختر الوظيفة",
      onlyActive: true,
      selectedValue: selectedJobId || "",
      includeJobId: selectedJobId || null,
    });
    // keep placeholder unselectable as value but selectable element exists
    if (!selectedJobId) elements.jobId.value = "";
  }

  function openClientModal() {
    elements.modal.classList.add("is-visible");
    elements.overlay.classList.add("is-visible");

    elements.modal.setAttribute("aria-hidden", "false");
    elements.overlay.setAttribute("aria-hidden", "false");

    document.body.classList.add("modal-open");

    setTimeout(() => {
      elements.name.focus();
    }, 100);
  }

  function detailCard(label, value) {
    return (
      '<div class="client-detail-item"><span>' +
      label +
      "</span><strong>" +
      (value || "-") +
      "</strong></div>"
    );
  }

  function openDetailsModal(member) {
    if (!elements.detailsModal || !elements.detailsOverlay) {
      return;
    }
    const cases = getClientCases(member);
    const typeLabel =
      member.clientType === "company"
        ? "شركة"
        : member.clientType === "other"
          ? "أخرى"
          : "فرد";
    const rows = [
      detailCard("رقم الموكل", escapeHTML(String(member.id || "-"))),
      detailCard("الاسم الكامل", escapeHTML(member.name || "-")),
      detailCard("نوع الموكل", escapeHTML(typeLabel)),
      detailCard("رقم الهاتف", escapeHTML(member.mobile || "-")),
      detailCard("رقم الهاتف البديل", escapeHTML(member.altPhone || "-")),
      detailCard("البريد الإلكتروني", escapeHTML(member.email || "-")),
      detailCard("الرقم القومي", escapeHTML(member.nationalId || "-")),
      detailCard("الجنسية", escapeHTML(member.nationality || "-")),
      detailCard("الوظيفة", escapeHTML(getJobDisplayName(member) || "-")),
      detailCard("العنوان", escapeHTML(member.address || "-")),
      detailCard(
        "تاريخ التسجيل",
        escapeHTML(
          member.registrationDate || formatDate(member.createdAt) || "-",
        ),
      ),
      detailCard("الحالة", escapeHTML(member.active ? "نشط" : "غير نشط")),
    ];

    const caseList = cases.length
      ? '<div class="related-cases-grid">' +
        cases
          .map((cc) => {
            const num = escapeHTML(
              (cc.caseNumber || "-") +
                "-" +
                String(cc.caseYear || "").slice(-2),
            );
            const status = String(cc.status || "");
            const statusClass =
              status === "مكتملة"
                ? "completed"
                : status === "تحتاج متابعة"
                  ? "warning"
                  : "following";
            const subject = escapeHTML(cc.subject || cc.caseType || "قضية");
            const court = escapeHTML(cc.court || "-");
            const regDate = escapeHTML(
              (cc.registrationDate || "").replaceAll("-", "/") || "-",
            );
            const caseType = escapeHTML(cc.caseType || "-");
            return `
            <button type="button" class="related-case-card" data-open-case-id="${escapeHTML(String(cc.id || ""))}">
              <div class="related-case-top">
                <div>
                  <div class="related-case-number">${subject}</div>
                  <div style="color:#64748b;font-size:.78rem;margin-top:2px;">رقم القضية: ${num}</div>
                </div>
                <span class="case-status-pill ${statusClass}">${escapeHTML(status || "غير محدد")}</span>
              </div>
              <div class="related-case-meta">
                <div><strong>النوع:</strong> ${caseType}</div>
                <div><strong>المحكمة:</strong> ${court}</div>
                <div><strong>تاريخ التسجيل:</strong> ${regDate}</div>
              </div>
            </button>`;
          })
          .join("") +
        "</div>"
      : '<div class="insight-empty" style="margin-top:8px;">لا توجد قضايا مرتبطة بهذا العميل بعد.</div>';

    const notes = String(member.notes || "").trim();

    elements.detailsBody.innerHTML =
      '<section class="client-detail-section"><h3>بيانات العميل الأساسية</h3><div class="client-details-grid">' +
      rows.join("") +
      "</div></section>" +
      '<section class="client-detail-section"><h3>ملاحظات</h3><div class="client-detail-item is-wide"><strong>' +
      (notes ? escapeHTML(notes) : "لا توجد ملاحظات مسجلة.") +
      "</strong></div></section>" +
      '<section class="client-detail-section">' +
      '<div class="related-cases-header">' +
      '<div><h3 class="related-cases-title">القضايا المرتبطة</h3><div style="color:#64748b;font-size:12px;margin-top:4px;">اضغط على أي قضية لفتح تفاصيلها مباشرة في صفحة إدارة القضايا.</div></div>' +
      '<span class="insight-pill">' +
      cases.length +
      " قضية</span>" +
      "</div>" +
      caseList +
      "</section>";

    if (elements.detailsCasesLink) {
      elements.detailsCasesLink.href =
        "court.html?clientId=" +
        encodeURIComponent(String(member.id || "")) +
        "&clientName=" +
        encodeURIComponent(String(member.name || ""));
    }

    // bind case clicks (delegated once per render)
    elements.detailsBody
      .querySelectorAll("[data-open-case-id]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const caseId = btn.getAttribute("data-open-case-id");
          if (!caseId) return;
          window.location.href =
            "court.html?caseId=" + encodeURIComponent(caseId);
        });
      });

    detailReturnFocus = document.activeElement;
    elements.detailsModal.classList.add("is-visible");
    elements.detailsOverlay.classList.add("is-visible");
    elements.detailsModal.setAttribute("aria-hidden", "false");
    elements.detailsOverlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    setTimeout(() => elements.closeDetails?.focus(), 120);
  }

  function closeDetailsModal() {
    if (!elements.detailsModal || !elements.detailsOverlay) return;
    elements.detailsModal.classList.remove("is-visible");
    elements.detailsOverlay.classList.remove("is-visible");
    elements.detailsModal.setAttribute("aria-hidden", "true");
    elements.detailsOverlay.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".mizan-modal.is-visible")) {
      document.body.classList.remove("modal-open");
    }
    if (detailReturnFocus?.isConnected) {
      detailReturnFocus.focus();
      detailReturnFocus = null;
    }
  }
  function resolveCaseLabel(cc) {
    const num = (cc.caseNumber || "-") + "/" + (cc.caseYear || "-");
    const subject = cc.subject || cc.caseType || "قضية";
    return subject + " - " + num;
  }

  function closeClientModal() {
    elements.modal.classList.remove("is-visible");
    elements.overlay.classList.remove("is-visible");

    elements.modal.setAttribute("aria-hidden", "true");
    elements.overlay.setAttribute("aria-hidden", "true");

    document.body.classList.remove("modal-open");

    resetForm();
  }

  function resetForm() {
    elements.form.reset();

    editingMemberId = null;
    selectedImage = "";

    elements.formTitle.textContent = "إضافة عميل جديد";
    elements.submitButton.textContent = "حفظ العميل";

    elements.imagePreview.src = "../pic/images.png";
    populateJobDropdown("");
    if (elements.clientType) elements.clientType.value = "individual";
    if (elements.altPhone) elements.altPhone.value = "";
    if (elements.email) elements.email.value = "";
    if (elements.notes) elements.notes.value = "";
    if (elements.registrationDate)
      elements.registrationDate.value = new Date().toISOString().slice(0, 10);

    if (elements.activeField) {
      elements.activeField.classList.add("hidden");
    }

    if (elements.clientActive) {
      elements.clientActive.checked = true;
    }

    elements.form.querySelectorAll("input, select").forEach((input) => {
      input.setCustomValidity("");
    });
  }

  /* =========================
     7. ADD CLIENT
  ========================= */

  function openAddModal() {
    resetForm();
    openClientModal();
  }

  /* =========================
     8. EDIT CLIENT
  ========================= */

  function editClient(id) {
    const member = members.find((item) => String(item.id) === String(id));

    if (!member) {
      showToast("لم يتم العثور على العميل.", "error");
      return;
    }

    resetForm();

    editingMemberId = member.id;
    selectedImage = member.image || "";

    elements.name.value = member.name;
    let jobId = member.jobId || "";
    if (!jobId && member.occupation && window.MizanData?.getJobByName) {
      const match = window.MizanData.getJobByName(member.occupation);
      if (match) jobId = match.id;
    }
    populateJobDropdown(jobId);
    if (jobId) elements.jobId.value = jobId;
    elements.mobile.value = member.mobile;
    elements.nationalId.value = member.nationalId;
    elements.nationality.value = member.nationality;
    elements.address.value = member.address || "";
    if (elements.altPhone) elements.altPhone.value = member.altPhone || "";
    if (elements.email) elements.email.value = member.email || "";
    if (elements.clientType)
      elements.clientType.value = member.clientType || "individual";
    if (elements.notes) elements.notes.value = member.notes || "";
    if (elements.registrationDate)
      elements.registrationDate.value =
        member.registrationDate ||
        (member.createdAt ? String(member.createdAt).slice(0, 10) : "");

    elements.imagePreview.src = safeImageSource(member.image);

    if (elements.clientActive) {
      elements.clientActive.checked = member.active;
    }

    if (elements.activeField) {
      elements.activeField.classList.remove("hidden");
    }

    elements.formTitle.textContent = "تعديل بيانات العميل";
    elements.submitButton.textContent = "حفظ التعديلات";

    openClientModal();
  }

  /* =========================
     9. DELETE CLIENT
  ========================= */

  function deleteClient(id) {
    const member = members.find((item) => String(item.id) === String(id));

    if (!member) return;

    const linkedCases = getCasesSafe().filter(
      (cc) =>
        String(cc && cc.clientId) === String(member.id) ||
        (!cc.clientId &&
          normalizeText(cc && cc.clientName) === normalizeText(member.name)),
    );
    if (linkedCases.length > 0) {
      const ok = window.confirm(
        `هذا العميل مرتبط بـ ${linkedCases.length} قضية. لا يمكن الحذف الآمن دون كسر الربط. هل تريد جعله "غير نشط" بدلاً من الحذف؟`,
      );
      if (ok) {
        member.active = false;
        member.updatedAt = new Date().toISOString();
        if (saveMembers()) {
          renderAll();
          showToast(
            "تم تعطيل العميل مع الحفاظ على القضايا المرتبطة.",
            "success",
          );
        }
      }
      return;
    }
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف العميل "${member.name}"؟`,
    );
    if (!confirmed) return;

    const oldMembers = [...members];

    members = members.filter((item) => String(item.id) !== String(id));

    if (!saveMembers()) {
      members = oldMembers;
      return;
    }

    renderAll();

    showToast("تم حذف العميل بنجاح.");
  }

  /* =========================
     10. DUPLICATE VALIDATION
  ========================= */

  function checkDuplicates(mobile, nationalId) {
    return members.find((member) => {
      if (editingMemberId && String(member.id) === String(editingMemberId)) {
        return false;
      }

      return (
        normalizeText(member.mobile) === normalizeText(mobile) ||
        normalizeText(member.nationalId) === normalizeText(nationalId)
      );
    });
  }

  /* =========================
     11. IMAGE UPLOAD
  ========================= */

  function readImage(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        resolve("");
        return;
      }

      const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
      ];

      if (!allowedTypes.includes(file.type)) {
        reject(new Error("نوع الصورة غير مدعوم."));
        return;
      }

      if (file.size > MAX_IMAGE_SIZE) {
        reject(new Error("حجم الصورة يجب ألا يتجاوز 2 ميجابايت."));
        return;
      }

      const reader = new FileReader();

      reader.onload = () => {
        resolve(reader.result);
      };

      reader.onerror = () => {
        reject(new Error("تعذر قراءة الصورة."));
      };

      reader.readAsDataURL(file);
    });
  }

  if (elements.imageInput) {
    elements.imageInput.addEventListener("change", async () => {
      const file = elements.imageInput.files?.[0];

      if (!file) return;

      try {
        selectedImage = await readImage(file);

        elements.imagePreview.src = selectedImage;
      } catch (error) {
        elements.imageInput.value = "";
        selectedImage = "";

        elements.imagePreview.src = "../pic/images.png";

        showToast(error.message, "error");
      }
    });
  }

  /* =========================
     12. FORM SUBMIT
  ========================= */

  async function submitClientForm(event) {
    // منع إعادة تحميل الصفحة
    event.preventDefault();

    // منع تنفيذ الحفظ أكثر من مرة
    if (elements.submitButton.disabled) return;

    // التحقق من صحة الحقول المطلوبة
    if (!elements.form.reportValidity()) {
      return;
    }

    const name = elements.name.value.trim();
    const jobId = elements.jobId.value.trim();
    const job = jobId ? window.MizanData?.getJobById?.(jobId) : null;
    const occupation = job ? job.name : "";
    const mobile = elements.mobile.value.trim();
    const altPhone = elements.altPhone ? elements.altPhone.value.trim() : "";
    const email = elements.email ? elements.email.value.trim() : "";
    const clientType = elements.clientType
      ? elements.clientType.value
      : "individual";
    const notes = elements.notes ? elements.notes.value.trim() : "";
    const registrationDate = elements.registrationDate
      ? elements.registrationDate.value
      : "";
    const nationalId = elements.nationalId.value.trim();
    const nationality = elements.nationality.value.trim();
    const address = elements.address.value.trim();

    if (!name || !jobId || !job || !mobile || !nationalId || !nationality) {
      showToast("من فضلك أكمل جميع الحقول المطلوبة واختر الوظيفة.", "error");

      return;
    }

    if (job.status !== "active") {
      const existingSame =
        editingMemberId &&
        members.find(
          (m) =>
            String(m.id) === String(editingMemberId) &&
            String(m.jobId) === String(jobId),
        );
      if (!existingSame) {
        showToast("لا يمكن تعيين وظيفة غير مفعلة لسجل جديد.", "error");
        return;
      }
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast("البريد الإلكتروني غير صالح.", "error");
      return;
    }
    if (altPhone && altPhone === mobile) {
      showToast(
        "رقم الهاتف البديل يجب أن يكون مختلفاً عن رقم الهاتف الأساسي.",
        "error",
      );
      return;
    }
    const duplicate = members.find((m) => {
      if (editingMemberId && String(m.id) === String(editingMemberId))
        return false;
      return (
        normalizeText(m.mobile) === normalizeText(mobile) ||
        (nationalId &&
          normalizeText(m.nationalId) === normalizeText(nationalId))
      );
    });

    if (duplicate) {
      if (normalizeText(duplicate.mobile) === normalizeText(mobile)) {
        showToast("رقم الهاتف مسجل بالفعل لعميل آخر.", "error");
      } else {
        showToast("الرقم القومي مسجل بالفعل لعميل آخر.", "error");
      }

      return;
    }

    elements.submitButton.disabled = true;
    elements.submitButton.textContent = "جارٍ الحفظ...";

    try {
      let image = selectedImage;

      const imageFile = elements.imageInput?.files?.[0];

      // قراءة الصورة لو المستخدم اختار صورة جديدة
      if (imageFile) {
        image = await readImage(imageFile);
      }

      const existingMember = editingMemberId
        ? members.find((item) => String(item.id) === String(editingMemberId))
        : null;

      const clientData = {
        id: editingMemberId || generateId(),

        name,
        jobId,
        occupation,
        mobile,
        altPhone,
        email,
        clientType,
        notes,
        registrationDate:
          registrationDate ||
          (existingMember && existingMember.registrationDate) ||
          new Date().toISOString().slice(0, 10),
        nationalId,
        nationality,
        address,

        image: image || existingMember?.image || "",

        active: editingMemberId
          ? Boolean(elements.clientActive?.checked)
          : true,

        createdAt: existingMember?.createdAt || new Date().toISOString(),

        updatedAt: new Date().toISOString(),
      };

      const oldMembers = [...members];

      if (editingMemberId) {
        members = members.map((member) =>
          String(member.id) === String(editingMemberId) ? clientData : member,
        );
      } else {
        members.unshift(clientData);
      }

      // لا نغلق النافذة إلا بعد نجاح الحفظ
      const saved = saveMembers();

      if (!saved) {
        members = oldMembers;
        return;
      }

      currentPage = 1;

      renderAll();

      closeClientModal();

      showToast(
        editingMemberId
          ? "تم تحديث بيانات العميل بنجاح."
          : "تم إضافة العميل بنجاح.",
      );
    } catch (error) {
      console.error("Client submit error:", error);

      showToast(error.message || "حدث خطأ أثناء حفظ العميل.", "error");
    } finally {
      elements.submitButton.disabled = false;

      elements.submitButton.textContent = editingMemberId
        ? "حفظ التعديلات"
        : "حفظ العميل";
    }
  }

  /* =========================
     13. FILTER CLIENTS
  ========================= */

  function getFilteredMembers() {
    let result = [...members];

    const searchValue = normalizeText(elements.searchInput.value);

    const statusValue = elements.statusFilter.value;
    const clientTypeValue = elements.clientTypeFilter
      ? elements.clientTypeFilter.value
      : "all";

    if (searchValue) {
      result = result.filter((member) => {
        const occupationName = getJobDisplayName(member);
        return (
          normalizeText(member.name).includes(searchValue) ||
          normalizeText(member.mobile).includes(searchValue) ||
          normalizeText(member.altPhone).includes(searchValue) ||
          normalizeText(member.email).includes(searchValue) ||
          normalizeText(String(member.id)).includes(searchValue) ||
          normalizeText(member.nationalId).includes(searchValue) ||
          normalizeText(occupationName).includes(searchValue) ||
          normalizeText(member.nationality).includes(searchValue)
        );
      });
    }

    if (statusValue === "active") {
      result = result.filter((member) => member.active);
    }

    if (statusValue === "inactive") {
      result = result.filter((member) => !member.active);
    }

    if (clientTypeValue && clientTypeValue !== "all") {
      result = result.filter(
        (member) => (member.clientType || "individual") === clientTypeValue,
      );
    }

    const sortValue = elements.sortFilter.value;

    if (sortValue === "oldest") {
      result.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }
    if (sortValue === "newest") {
      result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    if (sortValue === "name-asc") {
      result.sort((a, b) => a.name.localeCompare(b.name, "ar"));
    }

    if (sortValue === "name-desc") {
      result.sort((a, b) => b.name.localeCompare(a.name, "ar"));
    }

    return result;
  }

  /* =========================
     14. RENDER TABLE
  ========================= */

  function renderTable(data) {
    if (!data.length) {
      elements.membersTable.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center;padding:35px;">
            <div style="color:#94a3b8;font-weight:700;">
              لا توجد بيانات عملاء لعرضها.
            </div>
          </td>
        </tr>
      `;
      return;
    }

    const cases = getCasesSafe();
    const caseCount = (member) =>
      cases.filter(
        (cc) =>
          String(cc && cc.clientId) === String(member.id) ||
          (!cc.clientId &&
            normalizeText(cc && cc.clientName) === normalizeText(member.name)),
      ).length;
    const typeLabel = (t) =>
      t === "company" ? "شركة" : t === "other" ? "أخرى" : "فرد";

    elements.membersTable.innerHTML = data
      .map(
        (member) => `
          <tr class="client-row-clickable" data-member-id="${escapeHTML(String(member.id))}">
           <td>
              <div class="client-cell">
                <img class="client-avatar" src="${safeImageSource(member.image)}" alt="${escapeHTML(member.name)}" onerror="this.src='../pic/images.png'" />
                <div class="client-name">
                  <strong>${escapeHTML(member.name)}</strong>
                  <span>${escapeHTML(member.email || member.nationality || "")}</span>
                </div>
              </div>
            </td>
            <td>${escapeHTML(member.mobile)}</td>
            <td>${typeLabel(member.clientType)}</td>
            <td>${escapeHTML(getJobDisplayName(member))}</td>
            <td>${caseCount(member)}</td>
            <td>${escapeHTML(member.registrationDate || formatDate(member.createdAt))}</td>
            <td>
              <span class="status-badge ${member.active ? "status-active" : "status-inactive"}">
                <span class="status-dot"></span>
                ${member.active ? "نشط" : "غير نشط"}
              </span>
            </td>
            <td>

              <div class="client-actions">
                <button class="table-action" type="button" data-action="details" data-id="${member.id}" title="عرض التفاصيل">
                  <span class="material-symbols-outlined" aria-hidden="true">visibility</span>
                </button>
                <button class="table-action" type="button" data-action="edit" data-id="${member.id}" title="تعديل">
                  <span class="material-symbols-outlined" aria-hidden="true">edit</span>
                </button>
                <button class="table-action danger" type="button" data-action="delete" data-id="${member.id}" title="حذف">
                  <span class="material-symbols-outlined" aria-hidden="true">delete</span>
                </button>
              </div>
            </td>
          </tr>
        `,
      )
      .join("");
  }

  /* =========================
     15. RENDER CARDS
  ========================= */

  function renderCards(data) {
    if (!elements.membersCards) return;
    if (!data.length) {
      elements.membersCards.innerHTML = "";
      return;
    }
    const cases = getCasesSafe();
    const caseCount = (member) =>
      cases.filter(
        (cc) =>
          String(cc && cc.clientId) === String(member.id) ||
          (!cc.clientId &&
            normalizeText(cc && cc.clientName) === normalizeText(member.name)),
      ).length;
    const typeLabel = (t) =>
      t === "company" ? "شركة" : t === "other" ? "أخرى" : "فرد";

    elements.membersCards.innerHTML = data
      .map(
        (member) => `
          <article class="client-card client-row-clickable" data-member-id="${escapeHTML(String(member.id))}">
            <div class="client-card-heading">
              <img class="client-avatar" src="${safeImageSource(member.image)}" alt="${escapeHTML(member.name)}" onerror="this.src='../pic/images.png'" />
              <div class="client-name">
                <strong>${escapeHTML(member.name)}</strong>
                <span>${escapeHTML(getJobDisplayName(member))}</span>
              </div>
            </div>

            <div class="client-card-details">
              <p><strong>رقم العميل:</strong> ${escapeHTML(String(member.id || "").slice(-8))}</p>
              <p><strong>الهاتف:</strong> ${escapeHTML(member.mobile)}</p>
              <p><strong>النوع:</strong> ${typeLabel(member.clientType)}</p>
              <p><strong>عدد القضايا:</strong> ${caseCount(member)}</p>
              <p><strong>تاريخ التسجيل:</strong> ${escapeHTML(member.registrationDate || formatDate(member.createdAt))}</p>
              <p><strong>الحالة:</strong>
                <span class="status-badge ${member.active ? "status-active" : "status-inactive"}">
                  <span class="status-dot"></span>
                  ${member.active ? "نشط" : "غير نشط"}
                </span>
              </p>
            </div>

            <div class="client-card-actions">
              <button class="secondary-button" type="button" data-action="details" data-id="${member.id}">التفاصيل</button>
              <button class="secondary-button" type="button" data-action="edit" data-id="${member.id}">تعديل</button>
              <button class="danger-button" type="button" data-action="delete" data-id="${member.id}">حذف</button>
            </div>
          </article>
        `,
      )
      .join("");
  }

  /* =========================
     16. RENDER STATISTICS
  ========================= */

  function getCasesSafe() {
    try {
      return window.MizanData && typeof window.MizanData.getCases === "function"
        ? window.MizanData.getCases()
        : JSON.parse(localStorage.getItem("mizan_cases") || "[]");
    } catch {
      return [];
    }
  }

  function countClientsWithCases() {
    return getLinkedClients().length;
  }

  function countNewClients() {
    const now = Date.now();
    const days30 = 30 * 24 * 60 * 60 * 1000;
    return members.filter((m) => {
      const d = new Date(m.registrationDate || m.createdAt || 0).getTime();
      return d && now - d <= days30;
    }).length;
  }

  function getClientCases(member) {
    const cases = getCasesSafe();
    const seen = new Set();
    return cases.filter((cc) => {
      const id = String(cc && cc.id ? cc.id : JSON.stringify(cc));
      if (seen.has(id)) return false;
      const linked =
        String(cc && cc.clientId) === String(member.id) ||
        (!cc.clientId &&
          normalizeText(cc && cc.clientName) === normalizeText(member.name));
      if (linked) seen.add(id);
      return linked;
    });
  }

  function normalizeSearch(value = "") {
    return String(value).trim().toLowerCase();
  }

  function matchesClientSearch(member, query) {
    const q = normalizeSearch(query);
    if (!q) return true;
    const hay = [
      member.name,
      member.mobile,
      member.altPhone,
      member.email,
      member.nationalId,
      member.id,
      getJobDisplayName(member),
      member.nationality,
      member.address,
      member.clientType === "company"
        ? "شركة company"
        : member.clientType === "other"
          ? "أخرى other"
          : "فرد individual",
    ]
      .map((v) => normalizeSearch(v))
      .join(" ");
    return hay.includes(q);
  }

  function getLinkedClients() {
    const seen = new Set();
    return members.filter((member) => {
      const id = String(member.id);
      if (seen.has(id)) return false;
      seen.add(id);
      return getClientCases(member).length > 0;
    });
  }

  function getRecentClients(limit = 5) {
    return [...members]
      .sort((a, b) => {
        const da =
          new Date(a.createdAt || a.registrationDate || 0).getTime() || 0;
        const db =
          new Date(b.createdAt || b.registrationDate || 0).getTime() || 0;
        return db - da;
      })
      .slice(0, limit);
  }

  function renderLinkedClients() {
    if (!elements.linkedClientsList) return;
    const q = normalizeSearch(linkedClientsSearch);
    const linkedBase = getLinkedClients().sort(
      (a, b) =>
        getClientCases(b).length - getClientCases(a).length ||
        String(a.name || "").localeCompare(String(b.name || ""), "ar"),
    );
    const linked = linkedBase.filter((member) =>
      matchesClientSearch(member, q),
    );
    if (elements.linkedClientsCount)
      elements.linkedClientsCount.textContent = String(linkedBase.length);
    if (elements.linkedClientsSearchClear)
      elements.linkedClientsSearchClear.hidden = !q;
    if (!linked.length) {
      elements.linkedClientsList.innerHTML = q
        ? '<div class="insight-empty">لا توجد نتائج مطابقة.</div>'
        : '<div class="insight-empty">لا يوجد عملاء مرتبطون بقضايا حاليًا.</div>';
      return;
    }
    elements.linkedClientsList.innerHTML = linked
      .slice(0, q ? 20 : 6)
      .map((member) => {
        const count = getClientCases(member).length;
        const sub = escapeHTML(
          getJobDisplayName(member) || member.mobile || "",
        );
        return `
        <div class="insight-item" data-action="details" data-id="${escapeHTML(member.id)}" role="button" tabindex="0">
          <div class="insight-item-main">
            <img class="insight-avatar" src="${safeImageSource(member.image)}" alt="${escapeHTML(member.name || "")}" onerror="this.src='../pic/images.png'" />
            <div class="insight-meta">
              <span class="insight-name">${escapeHTML(member.name || "-")}</span>
              <span class="insight-sub">${sub || "&nbsp;"}</span>
            </div>
          </div>
          <div class="insight-side">
            <span class="insight-pill">${count} قضية</span>
            <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span>
          </div>
        </div>`;
      })
      .join("");
  }

  function renderRecentClients() {
    if (!elements.recentClientsList) return;
    const q = normalizeSearch(recentClientsSearch);
    const recentBase = [...members].sort((a, b) => {
      const da =
        new Date(a.createdAt || a.registrationDate || 0).getTime() || 0;
      const db =
        new Date(b.createdAt || b.registrationDate || 0).getTime() || 0;
      return db - da;
    });
    const recent = q
      ? recentBase
          .filter((member) => matchesClientSearch(member, q))
          .slice(0, 20)
      : recentBase.slice(0, 5);
    if (elements.recentClientsCount)
      elements.recentClientsCount.textContent = String(
        q ? recent.length : Math.min(recentBase.length, 5),
      );
    if (elements.recentClientsSearchClear)
      elements.recentClientsSearchClear.hidden = !q;
    if (!recent.length) {
      elements.recentClientsList.innerHTML = q
        ? '<div class="insight-empty">لا توجد نتائج مطابقة.</div>'
        : '<div class="insight-empty">لا يوجد عملاء مضافون حديثًا.</div>';
      return;
    }
    elements.recentClientsList.innerHTML = recent
      .map((member) => {
        const typeLabel =
          member.clientType === "company"
            ? "شركة"
            : member.clientType === "other"
              ? "أخرى"
              : "فرد";
        const date = escapeHTML(
          member.registrationDate || formatDate(member.createdAt) || "-",
        );
        return `
        <div class="insight-item" data-action="details" data-id="${escapeHTML(member.id)}" role="button" tabindex="0">
          <div class="insight-item-main">
            <img class="insight-avatar" src="${safeImageSource(member.image)}" alt="${escapeHTML(member.name || "")}" onerror="this.src='../pic/images.png'" />
            <div class="insight-meta">
              <span class="insight-name">${escapeHTML(member.name || "-")}</span>
              <span class="insight-sub">${escapeHTML(typeLabel)} • ${date}</span>
            </div>
          </div>
          <div class="insight-side">
            <span class="insight-pill muted">${date}</span>
            <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span>
          </div>
        </div>`;
      })
      .join("");
  }
  function renderStatistics() {
    const total = members.length;
    const active = members.filter((member) => member.active).length;
    const inactive = total - active;
    if (elements.totalUsers) elements.totalUsers.textContent = total;
    if (elements.activeUsers) elements.activeUsers.textContent = active;
    if (elements.inactiveUsers) elements.inactiveUsers.textContent = inactive;
    if (elements.clientsWithCases)
      elements.clientsWithCases.textContent = countClientsWithCases();
    if (elements.newClients)
      elements.newClients.textContent = countNewClients();
  }

  /* =========================
     17. PAGINATION
  ========================= */

  function renderPagination(filteredMembers) {
    const total = filteredMembers.length;

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    if (currentPage > totalPages) {
      currentPage = totalPages;
    }

    const startIndex = (currentPage - 1) * pageSize;

    const endIndex = Math.min(startIndex + pageSize, total);

    const currentData = filteredMembers.slice(startIndex, endIndex);

    elements.pageIndicator.textContent = `${currentPage} / ${totalPages}`;

    elements.resultsSummary.textContent =
      total === 0
        ? "عرض 0 من 0 عميل"
        : `عرض ${startIndex + 1} - ${endIndex} من ${total} عميل`;

    elements.previousPage.disabled = currentPage <= 1;
    elements.nextPage.disabled = currentPage >= totalPages;

    return currentData;
  }

  /* =========================
     18. RENDER ALL
  ========================= */

  function renderAll() {
    renderStatistics();
    renderLinkedClients();
    renderRecentClients();

    const filteredMembers = getFilteredMembers();

    const currentData = renderPagination(filteredMembers);

    renderTable(currentData);
    renderCards(currentData);
  }

  /* =========================
     19. EVENT LISTENERS
  ========================= */

  // فتح نافذة إضافة عميل
  elements.addButton.addEventListener("click", openAddModal);

  // إغلاق النافذة
  elements.closeModal?.addEventListener("click", closeClientModal);

  elements.cancelModal?.addEventListener("click", closeClientModal);

  elements.closeDetails?.addEventListener("click", closeDetailsModal);
  elements.closeDetailsBtn?.addEventListener("click", closeDetailsModal);
  elements.detailsOverlay?.addEventListener("click", closeDetailsModal);

  elements.overlay.addEventListener("click", closeClientModal);

  // أهم جزء: ربط زرار الحفظ بالفورم
  elements.form.addEventListener("submit", submitClientForm);

  // البحث
  elements.searchInput.addEventListener("input", () => {
    currentPage = 1;
    renderAll();
  });

  // الفلترة
  elements.statusFilter.addEventListener("change", () => {
    currentPage = 1;
    renderAll();
  });

  // الترتيب
  elements.clientTypeFilter?.addEventListener("change", () => {
    currentPage = 1;
    renderAll();
  });
  elements.sortFilter.addEventListener("change", () => {
    currentPage = 1;
    renderAll();
  });

  // عدد العناصر في الصفحة
  elements.pageSize?.addEventListener("change", () => {
    const v = elements.pageSize.value;
    pageSize = v === "all" ? 999999 : Number(v) || DEFAULT_PAGE_SIZE;
    currentPage = 1;
    renderAll();
  });

  // الصفحة السابقة
  function getPrintFilterSummary() {
    const parts = [];
    const query = elements.searchInput?.value.trim();
    const statusValue = elements.statusFilter?.value || "all";
    const typeValue = elements.clientTypeFilter?.value || "all";
    const sortValue = elements.sortFilter?.value || "newest";
    if (query) parts.push("بحث: " + query);
    if (statusValue === "active") parts.push("الحالة: نشط");
    if (statusValue === "inactive") parts.push("الحالة: غير نشط");
    if (typeValue === "individual") parts.push("النوع: أفراد");
    if (typeValue === "company") parts.push("النوع: شركات");
    if (typeValue === "other") parts.push("النوع: أخرى");
    if (sortValue === "name-asc") parts.push("الترتيب: الاسم أ-ي");
    if (sortValue === "name-desc") parts.push("الترتيب: الاسم ي-أ");
    if (sortValue === "newest") parts.push("الترتيب: الأحدث إضافة");
    if (sortValue === "oldest") parts.push("الترتيب: الأقدم إضافة");
    return parts.length ? parts.join(" | ") : "كل العملاء";
  }

  function updatePrintHeader() {
    const filtered = getFilteredMembers();
    const now = new Date();
    const formatted = now.toLocaleString("ar-EG", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

    if (elements.printGeneratedAt)
      elements.printGeneratedAt.textContent = formatted;
    if (elements.printResultCount)
      elements.printResultCount.textContent = String(filtered.length);
    if (elements.printTotalCount)
      elements.printTotalCount.textContent = String(members.length);
    if (elements.printFilterSummary)
      elements.printFilterSummary.textContent = getPrintFilterSummary();
  }

  elements.printReportBtn?.addEventListener("click", () => {
    updatePrintHeader();
    document.body.classList.add("print-mode");
    window.print();
  });

  window.addEventListener("afterprint", () => {
    document.body.classList.remove("print-mode");
  });
  elements.previousPage?.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage--;
      renderAll();
    }
  });

  // الصفحة التالية
  elements.nextPage?.addEventListener("click", () => {
    const totalPages = Math.max(
      1,
      Math.ceil(getFilteredMembers().length / pageSize),
    );

    if (currentPage < totalPages) {
      currentPage++;
      renderAll();
    }
  });

  // تنفيذ التعديل والحذف من الجدول والكروت
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action][data-id]");

    if (!button) {
      const row = event.target.closest("[data-member-id]");
      if (!row || event.target.closest("a,button,input,select,textarea,label"))
        return;
      const id = row.getAttribute("data-member-id");
      const m = members.find((x) => String(x.id) === String(id));
      if (m) openDetailsModal(m);
      return;
    }

    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === "details") {
      const m = members.find((x) => String(x.id) === String(id));
      if (!m) return;
      openDetailsModal(m);
      return;
    }
    if (action === "edit") {
      editClient(id);
    }

    if (action === "delete") {
      deleteClient(id);
    }
  });

  // إغلاق النافذة بزر Escape (تفاصيل العميل أولاً ثم نموذج العميل)
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (elements.detailsModal?.classList.contains("is-visible")) {
      event.preventDefault();
      closeDetailsModal();
      return;
    }
    if (elements.modal?.classList.contains("is-visible")) {
      event.preventDefault();
      closeClientModal();
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === window.MizanData?.JOBS_KEY) {
      renderAll();
      if (elements.modal.classList.contains("is-visible")) {
        populateJobDropdown(elements.jobId.value);
      }
      return;
    }
    if (
      event.key === STORAGE_KEY ||
      event.key === (window.MizanData?.CASES_KEY || "mizan_cases")
    ) {
      if (event.key === STORAGE_KEY) {
        try {
          loadMembers();
        } catch {}
      }
      renderAll();
    }
  });

  window.addEventListener("mizan:data-changed", (e) => {
    const key = e?.detail?.key;
    if (
      !key ||
      key === STORAGE_KEY ||
      key === (window.MizanData?.CASES_KEY || "mizan_cases")
    ) {
      if (key === STORAGE_KEY) {
        try {
          loadMembers();
        } catch {}
      }
      renderAll();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (
      (e.key === "Enter" || e.key === " ") &&
      e.target.closest(".insight-item[data-action][data-id]")
    ) {
      e.preventDefault();
      e.target.closest(".insight-item[data-action][data-id]").click();
    }
  });

  /* =========================
     20. INITIALIZATION
  ========================= */

  loadMembers();

  if (elements.pageSize) {
    pageSize = Number(elements.pageSize.value) || DEFAULT_PAGE_SIZE;
  }

  renderAll();

  function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const clientId = String(params.get("clientId") || "").trim();
    if (!clientId) return;
    const member = members.find((m) => String(m.id) === String(clientId));
    if (member) {
      const filtered = getFilteredMembers();
      const idx = filtered.findIndex((m) => String(m.id) === String(member.id));
      const ps =
        pageSize === 999999
          ? Math.max(filtered.length, 1)
          : pageSize || DEFAULT_PAGE_SIZE;
      if (idx >= 0) currentPage = Math.floor(idx / ps) + 1;
      renderAll();
      openDetailsModal(member);
      // highlight row if present
      setTimeout(() => {
        const row = document.querySelector(
          '[data-member-id="' + CSS.escape(member.id) + '"]',
        );
        if (row) {
          row.scrollIntoView({ behavior: "smooth", block: "center" });
          row.style.outline = "2px solid #3b82f6";
          row.style.outlineOffset = "-2px";
        }
      }, 120);
    } else {
      showToast("لم يتم العثور على العميل المطلوب.", "error");
    }
  }

  // Independent section searches
  elements.linkedClientsSearchInput?.addEventListener("input", (e) => {
    linkedClientsSearch = e.target.value || "";
    renderLinkedClients();
  });
  elements.recentClientsSearchInput?.addEventListener("input", (e) => {
    recentClientsSearch = e.target.value || "";
    renderRecentClients();
  });
  elements.linkedClientsSearchClear?.addEventListener("click", () => {
    linkedClientsSearch = "";
    if (elements.linkedClientsSearchInput)
      elements.linkedClientsSearchInput.value = "";
    renderLinkedClients();
    elements.linkedClientsSearchInput?.focus();
  });
  elements.recentClientsSearchClear?.addEventListener("click", () => {
    recentClientsSearch = "";
    if (elements.recentClientsSearchInput)
      elements.recentClientsSearchInput.value = "";
    renderRecentClients();
    elements.recentClientsSearchInput?.focus();
  });

  applyUrlParams();

  console.log("MIZAN Clients System Initialized Successfully");
});
