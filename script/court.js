"use strict";

// ==========================================
// MIZAN - Case Management System
// Cases are always linked to clients by clientId.
// ==========================================

const STORAGE_KEY = "mizan_cases";
const CLIENTS_STORAGE_KEY = "members";

const seeds = [
  {
    id: "case-1",
    clientName: "بهاء سلطان",
    clientRole: "طاعن",
    clientPhone: "01000000000",
    registrationDate: "2025-12-21",
    serial: "111",
    caseYear: "2021",
    caseNumber: "111",
    caseType: "تجاري",
    court: "المحكمة الابتدائية",
    circuit: "جنايات أول",
    subject: "موضوع تجاري",
    lawyer: "خالد الصاوي",
    status: "قيد المتابعة",
    opponentName: "",
    opponentPhone: "",
    notes: "",
  },
  {
    id: "case-2",
    clientName: "بهاء سلطان",
    clientRole: "مدعى عليه",
    clientPhone: "01000000001",
    registrationDate: "2025-12-24",
    serial: "222",
    caseYear: "2025",
    caseNumber: "222",
    caseType: "مدني",
    court: "مجلس الدولة",
    circuit: "مدني أول",
    subject: "موضوع مدني",
    lawyer: "أكرم حسني",
    status: "مكتملة",
    opponentName: "",
    opponentPhone: "",
    notes: "",
  },
  {
    id: "case-3",
    clientName: "ياسر جلال",
    clientRole: "متهم",
    clientPhone: "01000000002",
    registrationDate: "2025-12-25",
    serial: "333",
    caseYear: "2022",
    caseNumber: "333",
    caseType: "شرعي",
    court: "الضواحي الجزئية",
    circuit: "جنايات أول",
    subject: "موضوع شرعي",
    lawyer: "أكرم حسني",
    status: "تحتاج متابعة",
    opponentName: "",
    opponentPhone: "",
    notes: "",
  },
  {
    id: "case-4",
    clientName: "محمد عبد الصمد",
    clientRole: "مدعى عليه",
    clientPhone: "01000000003",
    registrationDate: "2025-12-25",
    serial: "444",
    caseYear: "2023",
    caseNumber: "444",
    caseType: "تجاري",
    court: "الضواحي الجزئية",
    circuit: "أسرة",
    subject: "موضوع تجاري",
    lawyer: "محمد تكال",
    status: "قيد المتابعة",
    opponentName: "",
    opponentPhone: "",
    notes: "",
  },
  {
    id: "case-5",
    clientName: "بهاء سلطان",
    clientRole: "مجني عليه",
    clientPhone: "01000000004",
    registrationDate: "2025-12-29",
    serial: "555",
    caseYear: "2020",
    caseNumber: "555",
    caseType: "عمالي",
    court: "الميناء الجزئية",
    circuit: "مدني ثاني",
    subject: "موضوع عمالي",
    lawyer: "خالد الصاوي",
    status: "قيد المتابعة",
    opponentName: "",
    opponentPhone: "",
    notes: "",
  },
];

// ==========================================
// DOM Elements
// ==========================================

const $ = (id) => document.getElementById(id);

const table = $("casesTable");
const cards = $("caseCards");
const modal = $("caseModal");
const overlay = $("caseOverlay");
const form = $("caseForm");
const clientSelect = $("clientId");
const clientSearchInput = $("clientSearch");
const clientSearchResults = $("clientSearchResults");

const searchInput = $("searchInput");
const statusFilter = $("statusFilter");
const typeFilter = $("typeFilter");
const courtFilter = $("courtFilter");
const clientFilter = $("clientFilter");
const dateFrom = $("dateFrom");
const dateTo = $("dateTo");
const pageSizeSelect = $("pageSize");
const clearFiltersButton = $("clearFiltersBtn");

const previousPageButton = $("previousPage");
const nextPageButton = $("nextPage");

const openModalButton = $("openModal");
const closeModalButton = $("closeModal");
const cancelModalButton = $("cancelModal");
const printButton = $("printButton");

const toastElement = $("toast");
const formError = $("caseFormError");
const submitButton = $("caseSubmitBtn");

const detailsModal = $("caseDetailsModal");
const detailsOverlay = $("caseDetailsOverlay");
const detailsBody = $("caseDetailsBody");
const closeDetailsButton = $("closeCaseDetails");
const closeDetailsButton2 = $("closeCaseDetailsBtn");
const editFromDetailsBtn = $("editFromDetails");
const openClientFromCaseLink = $("openClientFromCase");

// ==========================================
// Application State
// ==========================================

let cases = [];
let editingId = null;
let currentPage = 1;
let toastTimer = null;
let previousFocusElement = null;
let activeClientFilterId = "";
let activeClientFilterName = "";
let viewingCaseId = null;
let isSubmitting = false;

// ==========================================
// Utilities
// ==========================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });
}

function normalizeText(value = "") {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ar");
}

// Phone numbers are kept exactly as entered — no format restriction.
function normalizePhone(value) {
  return String(value ?? "").trim();
}

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `case-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getNextSerial() {
  const maxSerial = cases.reduce((max, item) => {
    const serial = Number(item.serial);
    return Number.isFinite(serial) ? Math.max(max, serial) : max;
  }, 110);
  return String(maxSerial + 1);
}

// ==========================================
// Local Storage
// ==========================================

function normalizeCase(item, index = 0) {
  const safeItem = item && typeof item === "object" ? item : {};
  return {
    id: String(safeItem.id || createId()),
    clientId: String(safeItem.clientId || ""),
    clientName: String(safeItem.clientName || ""),
    clientRole: String(safeItem.clientRole || ""),
    clientPhone: normalizePhone(safeItem.clientPhone),
    registrationDate: String(safeItem.registrationDate || ""),
    serial: String(safeItem.serial || index + 111),
    caseYear: String(safeItem.caseYear || ""),
    caseNumber: String(safeItem.caseNumber || ""),
    caseType: String(safeItem.caseType || ""),
    court: String(safeItem.court || ""),
    circuit: String(safeItem.circuit || ""),
    subject: String(safeItem.subject || ""),
    lawyer: String(safeItem.lawyer || ""),
    status: ["قيد المتابعة", "تحتاج متابعة", "مكتملة"].includes(safeItem.status)
      ? safeItem.status
      : "قيد المتابعة",
    opponentName: String(safeItem.opponentName || ""),
    opponentPhone: normalizePhone(safeItem.opponentPhone),
    opponentLawyer: String(safeItem.opponentLawyer || ""),
    opponentLawyerPhone: normalizePhone(safeItem.opponentLawyerPhone),
    notes: String(safeItem.notes || ""),
  };
}

function loadCases() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
      const initialCases = seeds.map((item) => ({ ...item }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialCases));
      return initialCases.map((item, index) => normalizeCase(item, index));
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Invalid cases data.");
    return parsed.map((item, index) => normalizeCase(item, index));
  } catch (error) {
    console.error("Error loading cases:", error);
    toast("تعذر قراءة البيانات المحفوظة.", true);
    return seeds.map((item, index) => normalizeCase(item, index));
  }
}

function saveCases(data = cases) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    try {
      window.dispatchEvent(
        new CustomEvent("mizan:data-changed", {
          detail: { key: STORAGE_KEY },
        }),
      );
    } catch {}
    return true;
  } catch (error) {
    console.error("Error saving cases:", error);
    toast("تعذر حفظ البيانات. تحقق من مساحة التخزين.", true);
    return false;
  }
}

// ==========================================
// Client Integration (single source of truth: members)
// ==========================================

function getStoredClients() {
  try {
    const raw = localStorage.getItem(CLIENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set();
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item === "object" &&
          String(item.id || "") &&
          String(item.name || ""),
      )
      .map((item) => ({
        id: String(item.id),
        name: String(item.name),
        mobile: normalizePhone(item.mobile),
        active: item.active !== false,
      }))
      .filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
  } catch (error) {
    console.error("Error loading clients:", error);
    return [];
  }
}

function getClientById(clientId) {
  const id = String(clientId || "");
  if (!id) return null;
  return getStoredClients().find((entry) => entry.id === id) || null;
}

function resolveClient(item) {
  if (!item) return null;
  return getClientById(item.clientId);
}

function displayClientName(item) {
  return resolveClient(item)?.name || String(item?.clientName || "-") || "-";
}

function displayClientPhone(item) {
  return resolveClient(item)?.mobile || String(item?.clientPhone || "-") || "-";
}

// Link legacy cases (stored with a name but no clientId) to their client
// record when an exact name match exists. This keeps one reliable identifier.
function linkLegacyCases() {
  const clients = getStoredClients();
  if (!clients.length) return;

  let changed = false;
  cases.forEach((item) => {
    if (item.clientId) return;
    const byName = clients.find(
      (client) => normalizeText(client.name) === normalizeText(item.clientName),
    );
    if (!byName) return;
    item.clientId = byName.id;
    changed = true;
  });

  if (changed) saveCases(cases);
}

function populateClientSelect(selectedId = "", fallbackName = "") {
  if (!clientSelect) return;

  const clients = getStoredClients().sort((a, b) =>
    String(a.name).localeCompare(String(b.name), "ar"),
  );
  const selected = String(selectedId || "");

  clientSelect.innerHTML = "";

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "اختر عميلاً مسجلاً (اختياري)";
  clientSelect.appendChild(placeholder);

  clients.forEach((client) => {
    const option = document.createElement("option");
    option.value = client.id;
    option.textContent = client.name;
    clientSelect.appendChild(option);
  });

  // Keep a link to clients that were deleted or stored without a match.
  if (selected && !clients.some((client) => client.id === selected)) {
    const missing = document.createElement("option");
    missing.value = selected;
    missing.textContent = fallbackName || "عميل غير مسجل";
    clientSelect.appendChild(missing);
  }

  clientSelect.value = selected;
}

function applySelectedClient() {
  if (!clientSelect || !form) return;

  const selected = clientSelect.selectedOptions[0];
  if (!selected || !selected.value) {
    if (clientSearchInput) {
      clientSearchInput.value = "";
    }
    return;
  }

  const client = getClientById(selected.value);
  if (!client) return;

  if (clientSearchInput) {
    clientSearchInput.value = client.name;
  }
  form.elements.clientName.value = client.name;
  form.elements.clientPhone.value = client.mobile;
  hideClientSearchResults();
  hideFormError();
}

function hideClientSearchResults() {
  if (!clientSearchResults) return;
  clientSearchResults.classList.add("hidden");
  clientSearchResults.innerHTML = "";
}

function selectClientFromSearch(client) {
  if (!client || !clientSelect) return;
  clientSelect.value = client.id;
  applySelectedClient();
}

function renderClientSearchResults(query = "") {
  if (!clientSearchResults) return;

  const normalizedQuery = normalizeText(query);
  const clients = getStoredClients()
    .filter((client) => {
      if (!normalizedQuery) return true;
      return normalizeText(`${client.name} ${client.mobile} ${client.id}`).includes(normalizedQuery);
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"))
    .slice(0, 20);

  if (!normalizedQuery) {
    hideClientSearchResults();
    return;
  }

  if (!clients.length) {
    clientSearchResults.innerHTML = `
      <button type="button" class="client-search-empty" disabled>
        لا يوجد عميل مطابق
      </button>
    `;
  } else {
    clientSearchResults.innerHTML = clients
      .map((client) => `
        <button type="button" class="client-search-result" data-client-id="${escapeHTML(client.id)}">
          <span class="client-search-avatar">${escapeHTML(String(client.name).trim().charAt(0) || "ع")}</span>
          <span class="client-search-meta">
            <strong>${escapeHTML(client.name)}</strong>
            <small>${escapeHTML(client.mobile || "لا يوجد رقم هاتف")}</small>
          </span>
          <span class="material-symbols-outlined client-search-check" aria-hidden="true">person_search</span>
        </button>
      `)
      .join("");
  }

  clientSearchResults.classList.remove("hidden");
}

function populateClientFilter() {
  if (!clientFilter) return;
  const clients = getStoredClients().sort((a, b) =>
    String(a.name).localeCompare(String(b.name), "ar"),
  );
  const selected = activeClientFilterId || clientFilter.value || "all";

  clientFilter.innerHTML = '<option value="all">كل العملاء</option>';

  clients.forEach((client) => {
    const option = document.createElement("option");
    option.value = client.id;
    option.textContent = client.name;
    clientFilter.appendChild(option);
  });

  if (
    selected !== "all" &&
    !clients.some((client) => client.id === selected)
  ) {
    const missing = document.createElement("option");
    missing.value = selected;
    missing.textContent = activeClientFilterName || "عميل غير مسجل";
    clientFilter.appendChild(missing);
  }

  clientFilter.value = selected || "all";
}

function populateCourtFilter() {
  if (!courtFilter) return;
  const current = courtFilter.value || "all";
  const courts = [
    ...new Set(cases.map((item) => String(item.court || "").trim()).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "ar"));

  courtFilter.innerHTML = '<option value="all">كل المحاكم</option>';
  courts.forEach((court) => {
    const option = document.createElement("option");
    option.value = court;
    option.textContent = court;
    courtFilter.appendChild(option);
  });

  courtFilter.value = courts.includes(current) ? current : "all";
}

function getCaseByIdSafe(id) {
  const needle = String(id || "");
  if (!needle) return null;
  return cases.find((item) => String(item.id) === needle) || null;
}

function renderClientFilterBanner() {
  let banner = $("clientFilterBanner");
  const anchor = document.querySelector(".directory-heading");

  if (!activeClientFilterId) {
    banner?.remove();
    return;
  }

  if (!banner) {
    banner = document.createElement("div");
    banner.id = "clientFilterBanner";
    banner.className = "client-filter-banner";
    if (anchor?.parentNode) anchor.parentNode.insertBefore(banner, anchor.nextSibling);
  }

  const client = getClientById(activeClientFilterId);
  const name = client?.name || activeClientFilterName || "عميل محدد";
  banner.innerHTML = `
    <div class="client-filter-banner-label">
      <span class="material-symbols-outlined" aria-hidden="true">filter_alt</span>
      <span>عرض قضايا العميل: ${escapeHTML(name)}</span>
    </div>
    <button id="clearClientFilterBtn" type="button" class="secondary-button">عرض كل القضايا</button>
  `;

  banner
    .querySelector("#clearClientFilterBtn")
    ?.addEventListener("click", () => {
      clearClientFilter();
    });
}

function clearClientFilter() {
  activeClientFilterId = "";
  activeClientFilterName = "";
  if (clientFilter) clientFilter.value = "all";
  const url = new URL(window.location.href);
  url.searchParams.delete("clientId");
  window.history.replaceState({}, "", url.toString());
  currentPage = 1;
  render();
}

// ==========================================
// Notifications
// ==========================================

function toast(message, error = false) {
  if (!toastElement) return;
  clearTimeout(toastTimer);
  toastElement.textContent = message;
  toastElement.className = error ? "toast show error" : "toast show";
  toastTimer = setTimeout(() => {
    toastElement.className = "toast";
  }, 3000);
}

function showFormError(message) {
  if (!formError) return;
  formError.textContent = message;
  formError.hidden = false;
}

function hideFormError() {
  if (!formError) return;
  formError.textContent = "";
  formError.hidden = true;
}

// ==========================================
// Modal Layer Management
// ==========================================

function anyModalVisible() {
  return Boolean(
    document.querySelector(".mizan-modal.is-visible"),
  );
}

function syncBodyScroll() {
  document.body.classList.toggle("modal-open", anyModalVisible());
}

function showDialog(dialog, backdrop, focusTarget) {
  if (!dialog || !backdrop) return;
  previousFocusElement = document.activeElement;
  backdrop.classList.add("is-visible");
  dialog.classList.add("is-visible");
  backdrop.setAttribute("aria-hidden", "false");
  dialog.setAttribute("aria-hidden", "false");
  syncBodyScroll();
  if (focusTarget) {
    setTimeout(() => focusTarget.focus(), 120);
  }
}

function hideDialog(dialog, backdrop) {
  if (!dialog || !backdrop) return;
  backdrop.classList.remove("is-visible");
  dialog.classList.remove("is-visible");
  backdrop.setAttribute("aria-hidden", "true");
  dialog.setAttribute("aria-hidden", "true");
  syncBodyScroll();
  if (previousFocusElement?.isConnected) {
    previousFocusElement.focus();
    previousFocusElement = null;
  }
}

// ==========================================
// Case Details Modal — sectioned layout
// ==========================================

function detailItem(label, value, options = {}) {
  const { wide = false, muted = false, ltr = false, className = "" } = options;
  const display = value === "" || value === null || value === undefined ? "-" : value;
  return `
    <div class="detail-item${wide ? " is-wide" : ""}">
      <span class="detail-label">${escapeHTML(label)}</span>
      <span class="detail-value${muted ? " is-muted" : ""}${ltr ? " ltr" : ""}${className ? ` ${className}` : ""}">${display}</span>
    </div>
  `;
}

function detailSection(icon, title, content) {
  return `
    <section class="detail-section">
      <div class="detail-section-heading">
        <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
        <h3>${title}</h3>
      </div>
      <div class="detail-grid">${content}</div>
    </section>
  `;
}

function statusNote(status) {
  if (status === "مكتملة") return "تم إنهاء القضية وإغلاق ملفها.";
  if (status === "تحتاج متابعة") return "تتطلب هذه القضية إجراءً أو متابعة عاجلة.";
  return "القضية قيد المتابعة والعمل جارٍ عليها.";
}

function openCaseDetails(item) {
  if (!item || !detailsModal || !detailsOverlay) return;
  viewingCaseId = item.id;

  const client = resolveClient(item);
  const clientName = client?.name || item.clientName || "-";
  const clientPhone = client?.mobile || item.clientPhone || "-";
  const shortYear = String(item.caseYear || "").slice(-2);
  const caseNumber = `${item.caseNumber || "-"}${shortYear ? `-${shortYear}` : ""}`;

  const notes = String(item.notes || "").trim();

  detailsBody.innerHTML = [
    detailSection(
      "folder_open",
      "نظرة عامة على القضية",
      detailItem("رقم القضية", escapeHTML(caseNumber), { ltr: true }) +
      detailItem("سنة القضية", escapeHTML(item.caseYear || "-"), { ltr: true }) +
      detailItem("نوع القضية", escapeHTML(item.caseType || "-")) +
      detailItem("الرقم المسلسل", escapeHTML(item.serial || "-"), { ltr: true }) +
      detailItem("تاريخ التسجيل", escapeHTML(String(item.registrationDate || "").replaceAll("-", "/") || "-"), { ltr: true }),
    ),
    detailSection(
      "person",
      "بيانات العميل",
      detailItem("اسم العميل", escapeHTML(clientName)) +
      detailItem("صفة العميل", escapeHTML(item.clientRole || "-")) +
      detailItem("رقم هاتف العميل", escapeHTML(clientPhone), { ltr: true }) +
      (client
        ? detailItem("رقم العميل", escapeHTML(client.id), { ltr: true, muted: true })
        : detailItem("رقم العميل", "غير مرتبط بسجل عملاء", { muted: true })),
    ),
    detailSection(
      "account_balance",
      "المحكمة والبيانات القانونية",
      detailItem("المحكمة", escapeHTML(item.court || "-")) +
      detailItem("الدائرة", escapeHTML(item.circuit || "-")) +
      detailItem("موضوع الدعوى", escapeHTML(item.subject || "-"), { wide: true }) +
      detailItem("محامي القضية", escapeHTML(item.lawyer || "-")) +
      detailItem("اسم الخصم", escapeHTML(item.opponentName || "-")) +
      detailItem("هاتف الخصم", escapeHTML(item.opponentPhone || "-"), { ltr: true }) +
      detailItem("محامي الخصم", escapeHTML(item.opponentLawyer || "-")) +
      detailItem("هاتف محامي الخصم", escapeHTML(item.opponentLawyerPhone || "-"), { ltr: true }),
    ),
    detailSection(
      "verified_user",
      "حالة القضية",
      `<div class="detail-item is-wide">
        <span class="detail-label">الحالة الحالية</span>
        <span class="detail-value detail-status">${statusBadge(item.status)}<span class="detail-status-note">${escapeHTML(statusNote(item.status))}</span></span>
      </div>`,
    ),
    detailSection(
      "notes",
      "ملاحظات إضافية",
      detailItem("ملاحظات", notes ? escapeHTML(notes) : "لا توجد ملاحظات مسجلة.", {
        wide: true,
        muted: !notes,
        className: "detail-notes",
      }),
    ),
  ].join("");

  const title = $("caseDetailsTitle");
  if (title) title.textContent = `قضية ${caseNumber}`;

  if (openClientFromCaseLink) {
    if (item.clientId) {
      openClientFromCaseLink.href = `clients.html?clientId=${encodeURIComponent(item.clientId)}`;
      openClientFromCaseLink.style.display = "inline-flex";
    } else {
      openClientFromCaseLink.href = "clients.html";
      openClientFromCaseLink.style.display = "none";
    }
  }

  // Never stack two dialogs on top of each other.
  if (modal?.classList.contains("is-visible")) closeCaseModal(false);
  showDialog(detailsModal, detailsOverlay, closeDetailsButton);
}

function closeCaseDetails(restoreFocus = true) {
  if (!detailsModal || !detailsOverlay) return;
  hideDialog(detailsModal, detailsOverlay);
  viewingCaseId = null;
  if (!restoreFocus) previousFocusElement = null;
}

// ==========================================
// Status
// ==========================================

function statusClass(status) {
  if (status === "مكتملة") return "completed";
  if (status === "تحتاج متابعة") return "warning";
  return "following";
}

function statusBadge(status) {
  return `<span class="status-badge ${statusClass(status)}">${escapeHTML(status || "-")}</span>`;
}

// ==========================================
// Row actions
// ==========================================

function actions(item) {
  const id = escapeHTML(item.id);
  return `
    <div class="row-actions">
      <button class="action-button" type="button" data-action="view" data-id="${id}" title="عرض تفاصيل القضية" aria-label="عرض تفاصيل القضية">
        <span class="material-symbols-outlined">visibility</span>
      </button>
      <button class="action-button" type="button" data-action="edit" data-id="${id}" title="تعديل القضية" aria-label="تعديل القضية">
        <span class="material-symbols-outlined">edit</span>
      </button>
      <button class="action-button delete" type="button" data-action="delete" data-id="${id}" title="حذف القضية" aria-label="حذف القضية">
        <span class="material-symbols-outlined">delete</span>
      </button>
    </div>
  `;
}

// ==========================================
// Search & Filters
// ==========================================

function caseMatchesClient(item, clientId, clientName = "") {
  if (!item) return false;
  const cid = String(clientId || "").trim();
  if (!cid || cid === "all") return true;
  if (String(item.clientId || "").trim() === cid) return true;
  // Fallback for legacy records that have no clientId stored.
  if (String(item.clientId || "").trim()) return false;
  return (
    normalizeText(item.clientName) === normalizeText(clientName) &&
    Boolean(normalizeText(clientName))
  );
}

function caseSearchText(item) {
  const client = resolveClient(item);
  const shortYear = String(item.caseYear || "").slice(-2);
  return normalizeText(
    [
      item.id,
      item.serial,
      item.caseNumber,
      item.caseYear,
      `${item.caseNumber || ""}-${shortYear}`,
      `${item.caseNumber || ""}/${item.caseYear || ""}`,
      item.caseType,
      item.court,
      item.circuit,
      item.subject,
      item.lawyer,
      item.status,
      item.registrationDate,
      item.opponentName,
      item.opponentPhone,
      item.notes,
      item.clientName,
      item.clientPhone,
      item.clientRole,
      client?.name || "",
      client?.mobile || "",
      client?.id || "",
    ].join(" "),
  );
}

function getFiltered() {
  const query = normalizeText(searchInput?.value || "");
  const status = statusFilter?.value || "all";
  const type = typeFilter?.value || "all";
  const court = courtFilter?.value || "all";
  const clientId = activeClientFilterId || clientFilter?.value || "all";
  const from = dateFrom?.value || "";
  const to = dateTo?.value || "";

  return cases.filter((item) => {
    if (query && !caseSearchText(item).includes(query)) return false;
    if (status !== "all" && item.status !== status) return false;
    if (type !== "all" && item.caseType !== type) return false;
    if (court !== "all" && item.court !== court) return false;
    if (!caseMatchesClient(item, clientId, activeClientFilterName)) return false;

    const registered = String(item.registrationDate || "");
    if (from && (!registered || registered < from)) return false;
    if (to && (!registered || registered > to)) return false;

    return true;
  });
}

function resetFilters() {
  if (searchInput) searchInput.value = "";
  if (statusFilter) statusFilter.value = "all";
  if (typeFilter) typeFilter.value = "all";
  if (courtFilter) courtFilter.value = "all";
  if (dateFrom) dateFrom.value = "";
  if (dateTo) dateTo.value = "";
  clearClientFilter();
}

// ==========================================
// Render
// ==========================================

function renderTable(items) {
  if (!table) return;

  if (!items.length) {
    table.innerHTML = `
      <tr>
        <td colspan="12">
          <div class="empty-state">
            <span class="material-symbols-outlined" style="font-size:38px;color:#9ab5c8;">search_off</span>
            <h3>لا توجد نتائج مطابقة</h3>
            <p>جرّب تغيير كلمات البحث أو خيارات التصفية.</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  table.innerHTML = items
    .map((item) => {
      const shortYear = String(item.caseYear || "").slice(-2);
      const caseNumber = `${escapeHTML(item.caseNumber || "-")}-${escapeHTML(shortYear || "-")}`;
      const name = escapeHTML(displayClientName(item));
      const nameCell = item.clientId
        ? `<a class="client-link" href="clients.html?clientId=${encodeURIComponent(item.clientId)}" title="فتح ملف العميل">${name}</a>`
        : `<strong>${name}</strong>`;

      return `
        <tr class="case-row" data-case-id="${escapeHTML(item.id)}">
          <td>${nameCell}</td>
          <td>${escapeHTML(item.clientRole || "-")}</td>
          <td>${escapeHTML(String(item.registrationDate || "").replaceAll("-", "/") || "-")}</td>
          <td class="number-cell">${escapeHTML(item.serial || "-")}</td>
          <td class="number-cell">${caseNumber}</td>
          <td>${escapeHTML(item.caseType || "-")}</td>
          <td>${escapeHTML(item.court || "-")}</td>
          <td>${escapeHTML(item.circuit || "-")}</td>
          <td>${escapeHTML(item.subject || "-")}</td>
          <td>${escapeHTML(item.lawyer || "-")}</td>
          <td>${statusBadge(item.status)}</td>
          <td>${actions(item)}</td>
        </tr>
      `;
    })
    .join("");
}

function renderCards(items) {
  if (!cards) return;

  if (!items.length) {
    cards.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-outlined" style="font-size:38px;color:#9ab5c8;">search_off</span>
        <h3>لا توجد نتائج مطابقة</h3>
      </div>
    `;
    return;
  }

  cards.innerHTML = items
    .map((item) => {
      const shortYear = String(item.caseYear || "").slice(-2);
      const name = escapeHTML(displayClientName(item));
      const nameMarkup = item.clientId
        ? `<a class="client-link" href="clients.html?clientId=${encodeURIComponent(item.clientId)}">${name}</a>`
        : `<strong>${name}</strong>`;

      return `
        <article class="case-card" data-case-id="${escapeHTML(item.id)}">
          <div class="case-card-heading">
            ${nameMarkup}
            ${actions(item)}
          </div>
          <dl>
            <div><dt>رقم القضية</dt><dd class="number-cell">${escapeHTML(item.caseNumber || "-")}-${escapeHTML(shortYear || "-")}</dd></div>
            <div><dt>الحالة</dt><dd>${statusBadge(item.status)}</dd></div>
            <div><dt>نوع القضية</dt><dd>${escapeHTML(item.caseType || "-")}</dd></div>
            <div><dt>المحكمة</dt><dd>${escapeHTML(item.court || "-")}</dd></div>
            <div><dt>محامي القضية</dt><dd>${escapeHTML(item.lawyer || "-")}</dd></div>
            <div><dt>تاريخ التسجيل</dt><dd>${escapeHTML(item.registrationDate || "-")}</dd></div>
          </dl>
        </article>
      `;
    })
    .join("");
}

function renderStatistics() {
  const total = cases.length;
  const active = cases.filter((item) => item.status === "قيد المتابعة").length;
  const pending = cases.filter((item) => item.status === "تحتاج متابعة").length;
  const completed = cases.filter((item) => item.status === "مكتملة").length;

  const values = {
    totalCount: total,
    activeCount: active,
    pendingCount: pending,
    completedCount: completed,
    followingCount: active + pending,
  };

  Object.entries(values).forEach(([id, value]) => {
    const element = $(id);
    if (element) element.textContent = String(value);
  });
}

function render() {
  renderClientFilterBanner();
  const filtered = getFiltered();
  const pageSize = Number(pageSizeSelect?.value) || 6;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  currentPage = Math.min(Math.max(currentPage, 1), totalPages);

  const start = (currentPage - 1) * pageSize;
  const pageItems = filtered.slice(start, start + pageSize);

  renderStatistics();
  renderTable(pageItems);
  renderCards(pageItems);

  if ($("tableInfo")) {
    $("tableInfo").textContent =
      `عرض ${filtered.length ? start + 1 : 0}-${Math.min(start + pageSize, filtered.length)} من ${filtered.length} قضية`;
  }

  if ($("pageIndicator")) {
    $("pageIndicator").textContent = `${currentPage} / ${totalPages}`;
  }

  if (previousPageButton) previousPageButton.disabled = currentPage <= 1;
  if (nextPageButton) nextPageButton.disabled = currentPage >= totalPages;
}

// ==========================================
// Add / Edit Case Form
// ==========================================

function openCaseModal(item = null) {
  editingId = item?.id ?? null;
  if (!form || !modal || !overlay) return;

  if (detailsModal?.classList.contains("is-visible")) {
    closeCaseDetails(false);
  }

  form.reset();
  hideFormError();

  populateClientSelect(
    item?.clientId,
    resolveClient(item)?.name || item?.clientName || "",
  );
  hideClientSearchResults();
  if (clientSearchInput) {
    const selectedClient = item?.clientId ? getClientById(item.clientId) : null;
    clientSearchInput.value = selectedClient?.name || item?.clientName || "";
  }

  if ($("caseModalTitle")) {
    $("caseModalTitle").textContent = item ? "تعديل القضية" : "إضافة قضية جديدة";
  }
  if (submitButton) {
    submitButton.textContent = item ? "حفظ التعديلات" : "حفظ القضية";
  }

  if (item) {
    Object.entries(item).forEach(([name, value]) => {
      const field = form.elements.namedItem(name);
      if (field && field !== clientSelect) field.value = value ?? "";
    });
    if (clientSelect) clientSelect.value = item.clientId || "";
  } else {
    form.elements.registrationDate.value = getLocalDate();
  }

  showDialog(modal, overlay, form.elements.clientName);
}

function closeCaseModal(restoreFocus = true) {
  if (!modal || !overlay) return;
  hideDialog(modal, overlay);
  editingId = null;
  isSubmitting = false;
  if (submitButton) {
    submitButton.disabled = false;
  }
  form?.reset();
  if (clientSearchInput) clientSearchInput.value = "";
  hideClientSearchResults();
  hideFormError();
  if (!restoreFocus) previousFocusElement = null;
}

function validateCase(values) {
  // Phone numbers are intentionally free-form.
  if (!/^\d{4}$/.test(String(values.caseYear || "").trim())) {
    showFormError("يرجى إدخال سنة قضية صحيحة مكونة من 4 أرقام.");
    form.elements.caseYear.focus();
    return false;
  }

  const requiredFields = [
    ["clientName", "اسم العميل"],
    ["clientPhone", "هاتف العميل"],
    ["registrationDate", "تاريخ التسجيل"],
    ["caseType", "نوع القضية"],
    ["caseNumber", "رقم القضية"],
    ["court", "المحكمة"],
    ["circuit", "الدائرة"],
    ["subject", "موضوع الدعوى"],
    ["lawyer", "محامي القضية"],
  ];

  for (const [name, label] of requiredFields) {
    if (!String(values[name] ?? "").trim()) {
      showFormError(`يرجى إدخال ${label}.`);
      form.elements.namedItem(name)?.focus();
      return false;
    }
  }

  return true;
}

function handleSubmit(event) {
  event.preventDefault();
  if (isSubmitting) return;

  isSubmitting = true;
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "جارٍ الحفظ...";
  }

  try {
    if (!form.reportValidity()) return;

    const values = Object.fromEntries(new FormData(form).entries());

    values.clientPhone = normalizePhone(values.clientPhone);
    values.opponentPhone = normalizePhone(values.opponentPhone);

    // The selected client is the source of truth for name and phone.
    const client = getClientById(values.clientId);
    if (client) {
      values.clientId = client.id;
      values.clientName = client.name;
      values.clientPhone = client.mobile;
    } else {
      values.clientId = "";
    }

    if (!validateCase(values)) return;

    const existing = cases.find((item) => item.id === editingId);
    const nextCase = {
      ...values,
      id: existing?.id ?? createId(),
      serial: existing?.serial ?? getNextSerial(),
    };

    const updatedCases = existing
      ? cases.map((item) => (item.id === existing.id ? nextCase : item))
      : [nextCase, ...cases];

    if (!saveCases(updatedCases)) return;

    cases = updatedCases;
    populateCourtFilter();
    populateClientFilter();
    currentPage = 1;
    render();
    closeCaseModal();

    toast(existing ? "تم تحديث القضية بنجاح." : "تمت إضافة القضية بنجاح.");
  } finally {
    isSubmitting = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = $("caseModalTitle")?.textContent === "تعديل القضية"
        ? "حفظ التعديلات"
        : "حفظ القضية";
    }
  }
}

// ==========================================
// Edit & Delete Actions
// ==========================================

function handleAction(event) {
  const button = event.target.closest("button[data-action]");

  if (!button) {
    const row = event.target.closest("[data-case-id]");
    if (!row) return;
    if (event.target.closest("a")) return;
    const item = getCaseByIdSafe(row.getAttribute("data-case-id"));
    if (item) openCaseDetails(item);
    return;
  }

  const item = getCaseByIdSafe(button.dataset.id);
  if (!item) return;

  if (button.dataset.action === "view") {
    openCaseDetails(item);
    return;
  }

  if (button.dataset.action === "edit") {
    openCaseModal(item);
    return;
  }

  if (button.dataset.action === "delete") {
    if (!window.confirm(`هل تريد حذف القضية رقم "${item.caseNumber}"؟`)) return;
    const updatedCases = cases.filter((entry) => entry.id !== item.id);
    if (!saveCases(updatedCases)) return;
    cases = updatedCases;
    populateCourtFilter();
    render();
    toast("تم حذف القضية بنجاح.");
  }
}

// ==========================================
// URL deep links
// ==========================================

function applyUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const caseId = String(params.get("caseId") || "").trim();
  const clientId = String(params.get("clientId") || "").trim();

  if (clientId) {
    activeClientFilterId = clientId;
    const client = getClientById(clientId);
    activeClientFilterName =
      client?.name || String(params.get("clientName") || "");
    renderClientFilterBanner();
  }

  if (caseId) {
    const target = getCaseByIdSafe(caseId);
    if (target) {
      const filtered = getFiltered();
      const pageSize = Number(pageSizeSelect?.value) || 6;
      const idx = filtered.findIndex((item) => item.id === target.id);
      currentPage = idx >= 0 ? Math.floor(idx / pageSize) + 1 : 1;
      render();
      openCaseDetails(target);
      setTimeout(() => {
        const row =
          document.querySelector(
            `[data-action="view"][data-id="${CSS.escape(target.id)}"]`,
          )?.closest("tr") ||
          document.querySelector(
            `.case-card[data-case-id="${CSS.escape(target.id)}"]`,
          );
        if (row) {
          row.classList.add("is-highlighted");
          row.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 140);
      return;
    }
    toast("لم يتم العثور على القضية المطلوبة.", true);
  }

  render();
}

// ==========================================
// Event Listeners (registered once)
// ==========================================

openModalButton?.addEventListener("click", () => openCaseModal());
closeModalButton?.addEventListener("click", () => closeCaseModal());
cancelModalButton?.addEventListener("click", () => closeCaseModal());
overlay?.addEventListener("click", () => closeCaseModal());

closeDetailsButton?.addEventListener("click", () => closeCaseDetails());
closeDetailsButton2?.addEventListener("click", () => closeCaseDetails());
detailsOverlay?.addEventListener("click", () => closeCaseDetails());

editFromDetailsBtn?.addEventListener("click", () => {
  const item = getCaseByIdSafe(viewingCaseId);
  closeCaseDetails(false);
  if (item) openCaseModal(item);
});

form?.addEventListener("submit", handleSubmit);
clientSelect?.addEventListener("change", applySelectedClient);
clientSearchInput?.addEventListener("input", () => {
  const query = clientSearchInput.value;
  if (!query.trim()) {
    if (clientSelect) clientSelect.value = "";
  }
  renderClientSearchResults(query);
});
clientSearchInput?.addEventListener("focus", () => {
  if (clientSearchInput.value.trim()) {
    renderClientSearchResults(clientSearchInput.value);
  }
});
clientSearchResults?.addEventListener("mousedown", (event) => {
  const button = event.target.closest("[data-client-id]");
  if (!button) return;
  event.preventDefault();
  const client = getClientById(button.dataset.clientId);
  if (client) selectClientFromSearch(client);
});
document.addEventListener("mousedown", (event) => {
  if (
    clientSearchResults &&
    !event.target.closest("#clientSearchResults") &&
    !event.target.closest("#clientSearch")
  ) {
    hideClientSearchResults();
  }
});

table?.addEventListener("click", handleAction);
cards?.addEventListener("click", handleAction);

const resetPageAndRender = () => {
  currentPage = 1;
  render();
};

searchInput?.addEventListener("input", resetPageAndRender);
statusFilter?.addEventListener("change", resetPageAndRender);
typeFilter?.addEventListener("change", resetPageAndRender);
courtFilter?.addEventListener("change", resetPageAndRender);
clientFilter?.addEventListener("change", () => {
  activeClientFilterId = clientFilter.value === "all" ? "" : clientFilter.value;
  activeClientFilterName =
    clientFilter.selectedOptions[0]?.textContent || "";
  currentPage = 1;
  render();
});
dateFrom?.addEventListener("change", resetPageAndRender);
dateTo?.addEventListener("change", resetPageAndRender);

pageSizeSelect?.addEventListener("change", resetPageAndRender);
clearFiltersButton?.addEventListener("click", resetFilters);

previousPageButton?.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    render();
  }
});

nextPageButton?.addEventListener("click", () => {
  const totalPages = Math.max(
    1,
    Math.ceil(
      getFiltered().length / (Number(pageSizeSelect?.value) || 6),
    ),
  );
  if (currentPage < totalPages) {
    currentPage++;
    render();
  }
});

printButton?.addEventListener("click", () => window.print());

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (detailsModal?.classList.contains("is-visible")) {
    event.preventDefault();
    closeCaseDetails();
  } else if (modal?.classList.contains("is-visible")) {
    event.preventDefault();
    closeCaseModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (
    modal?.classList.contains("is-visible") ||
    detailsModal?.classList.contains("is-visible") ||
    event.target.matches("input, select, textarea, button")
  ) {
    return;
  }

  if (event.key === "ArrowRight" && currentPage > 1) {
    currentPage--;
    render();
  }
  if (event.key === "ArrowLeft") {
    const totalPages = Math.max(
      1,
      Math.ceil(getFiltered().length / (Number(pageSizeSelect?.value) || 6)),
    );
    if (currentPage < totalPages) {
      currentPage++;
      render();
    }
  }
});

// Keep the page synchronised with the other MIZAN modules.
function refreshClientSources() {
  populateClientSelect(clientSelect?.value, clientSelect?.selectedOptions[0]?.textContent || "");
  populateClientFilter();
  render();
}

window.addEventListener("storage", (event) => {
  if (event.key === CLIENTS_STORAGE_KEY) {
    refreshClientSources();
    return;
  }
  if (event.key !== STORAGE_KEY) return;

  try {
    const parsed = event.newValue ? JSON.parse(event.newValue) : [];
    if (!Array.isArray(parsed)) return;
    cases = parsed.map((item, index) => normalizeCase(item, index));
    populateCourtFilter();
    populateClientFilter();
    render();
  } catch (error) {
    console.error("Storage synchronization error:", error);
    toast("حدث خطأ أثناء تحديث البيانات.", true);
  }
});

window.addEventListener("mizan:data-changed", (event) => {
  const key = event?.detail?.key;
  if (key === CLIENTS_STORAGE_KEY) {
    refreshClientSources();
  }
});

// ==========================================
// Initialize Application
// ==========================================

cases = loadCases();
linkLegacyCases();
populateClientSelect();
populateClientFilter();
populateCourtFilter();
applyUrlParams();

// Small, read-only integration surface for other MIZAN modules / QA.
window.MizanCases = {
  getCases: () => cases.map((item) => ({ ...item })),
  getCaseById: getCaseByIdSafe,
  openCaseDetails,
  refresh: render,
};
