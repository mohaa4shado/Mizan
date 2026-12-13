(function () {
  "use strict";

  var STORE = window.MizanFinanceStore || null;
  var STORAGE_KEY = (STORE && STORE.STORAGE_KEY) || "mizan_finance_transactions";
  var LEGACY_KEY = (STORE && STORE.LEGACY_KEY) || "ninja-financial-data";

  var state = {
    transactions: [],
    filters: {
      quick: "all",
      mode: "all", // all | specific | dayMonthYear | month | year | range
      specificDate: "",
      day: "",
      month: "",
      year: "",
      rangeStart: "",
      rangeEnd: "",
      type: "all",
      search: "",
      sort: "date_desc"
    },
    pagination: {
      page: 1,
      pageSize: 10
    },
    editingId: null
  };

  /* ---------- Utilities ---------- */
  function $(id) { return document.getElementById(id); }

  function uid() {
    return "TRX-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
  }

  function todayISO() {
    var d = new Date();
    return toISODate(d);
  }

  function toISODate(d) {
    var year = d.getFullYear();
    var month = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function parseDate(value) {
    if (!value) return null;
    var s = String(value).trim();
    if (!s) return null;
    // Accept YYYY-MM-DD or YYYY/MM/DD
    var m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (m) {
      var y = Number(m[1]);
      var mo = Number(m[2]);
      var da = Number(m[3]);
      var dt = new Date(y, mo - 1, da);
      if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === da) return dt;
      return null;
    }
    // Try native parse as fallback
    var d = new Date(s);
    if (!isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return null;
  }

  function normalizeDate(value) {
    var d = parseDate(value);
    return d ? toISODate(d) : "";
  }

  function isValidDateStr(value) {
    return !!normalizeDate(value);
  }

  function formatDateAr(value) {
    var d = parseDate(value);
    if (!d) return "-";
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "/" + m + "/" + day;
  }

  function formatMoney(value) {
    var num = Number(value) || 0;
    return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeParse(raw, fallback) {
    try { return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }

  function getPaymentMethodLabel(value) {
    var map = { cash: "نقدًا", bank: "تحويل بنكي", transfer: "تحويل", check: "شيك", other: "أخرى" };
    return map[value] || value || "-";
  }

  function getTypeLabel(type) {
    return type === "income" ? "إيراد" : "مصروف";
  }

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function endOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999); }

  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }

  function startOfWeek(d) {
    // Week starts Saturday (common in Arabic business contexts)? Or Sunday/Monday.
    // We'll use Saturday as start to be locale-friendly, but keep it simple.
    var day = d.getDay(); // 0 Sun ... 6 Sat
    // Make Saturday start: Sat=0, Sun=1, Mon=2, Tue=3, Wed=4, Thu=5, Fri=6
    var diff = (day - 6 + 7) % 7;
    return addDays(startOfDay(d), -diff);
  }

  function endOfWeek(d) {
    return addDays(startOfWeek(d), 6);
  }

  function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function endOfMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
  function startOfYear(d) { return new Date(d.getFullYear(), 0, 1); }
  function endOfYear(d) { return new Date(d.getFullYear(), 11, 31); }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function clamp(n, min, max) { return Math.min(Math.max(n, min), max); }

  function debounce(fn, delay) {
    var t = null;
    return function () {
      var args = arguments;
      var ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, delay);
    };
  }
  /* ---------- Storage / Migration ---------- */
  function normalizeTransaction(raw, index) {
    if (STORE && typeof STORE.normalizeTransaction === "function") {
      return STORE.normalizeTransaction(raw, index);
    }
    var t = raw && typeof raw === "object" ? raw : {};
    var type = t.type === "expense" ? "expense" : "income";
    var amount = Number(t.amount);
    if (!isFinite(amount) || amount < 0) amount = 0;
    var date = normalizeDate(t.date) || todayISO();
    var id = String(t.id || "").trim() || ("TRX-LEGACY-" + String(index + 1));
    var description = String(t.description || t.desc || "").trim();
    var client = String(t.client || t.name || t.clientName || "").trim();
    var paymentMethod = String(t.paymentMethod || t.method || "cash").trim() || "cash";
    var caseNumber = String(t.caseNumber || t.caseId || "").trim();
    var notes = String(t.notes || "").trim();
    var phone = String(t.phone || "").trim();
    if (phone && !notes) notes = "الهاتف: " + phone;
    else if (phone && notes && notes.indexOf(phone) === -1) notes = notes + " | الهاتف: " + phone;

    var createdAt = t.createdAt || new Date().toISOString();
    var updatedAt = t.updatedAt || createdAt;

    return {
      id: id,
      description: description,
      type: type,
      amount: amount,
      date: date,
      paymentMethod: paymentMethod,
      client: client,
      caseNumber: caseNumber,
      notes: notes,
      phone: phone,
      createdAt: createdAt,
      updatedAt: updatedAt
    };
  }

  function isValidStoredTransaction(tx) {
    if (STORE && typeof STORE.isValidTransaction === "function") {
      return STORE.isValidTransaction(tx);
    }
    if (!tx || typeof tx !== "object") return false;
    if (tx.deleted) return false;
    if (tx.type !== "income" && tx.type !== "expense") return false;
    var amount = Number(tx.amount);
    if (!isFinite(amount) || amount < 0) return false;
    return !!parseDate(tx.date);
  }

  function dedupeTransactions(list) {
    var byId = {};
    var order = [];
    (Array.isArray(list) ? list : []).forEach(function (item, index) {
      var tx = normalizeTransaction(item, index);
      if (!isValidStoredTransaction(tx)) return;
      var key = String(tx.id);
      if (!byId[key]) order.push(key);
      byId[key] = tx; // last occurrence wins
    });
    return order.map(function (k) { return byId[k]; });
  }

  function loadTransactions() {
    var stored = safeParse(localStorage.getItem(STORAGE_KEY), null);
    if (Array.isArray(stored)) {
      return dedupeTransactions(stored);
    }

    // Migrate legacy data
    var legacy = safeParse(localStorage.getItem(LEGACY_KEY), []);
    if (!Array.isArray(legacy) || legacy.length === 0) return [];

    var migrated = legacy.map(function (item, index) {
      var base = normalizeTransaction(item, index);
      // Ensure unique IDs for migrated records
      if (!item || !item.id) {
        base.id = "TRX-MIG-" + String(index + 1) + "-" + Math.abs(hashStr((item && item.date || "") + "|" + (item && item.description || "") + "|" + (item && item.amount || "") + "|" + index)).toString(36).toUpperCase();
      }
      base.createdAt = base.createdAt || new Date().toISOString();
      base.updatedAt = base.updatedAt || base.createdAt;
      return base;
    });

    var clean = dedupeTransactions(migrated);
    saveTransactions(clean);
    return clean;
  }

  function hashStr(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return h;
  }

  function saveTransactions(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    // Keep legacy key lightly in sync for backward compatibility (basic fields)
    try {
      var legacyMirror = list.map(function (t) {
        return {
          id: t.id,
          type: t.type,
          amount: t.amount,
          description: t.description,
          name: t.client || "",
          phone: t.phone || "",
          date: t.date
        };
      });
      localStorage.setItem(LEGACY_KEY, JSON.stringify(legacyMirror));
    } catch (e) {
      // ignore mirror failure
    }
  }

  function persist() {
    saveTransactions(state.transactions);
  }

  function generateUniqueId() {
    var id;
    do {
      id = uid();
    } while (state.transactions.some(function (t) { return t.id === id; }));
    return id;
  }

  /* ---------- Filtering ---------- */
  function getActiveRange() {
    var now = new Date();
    var mode = state.filters.mode;
    var f = state.filters;

    if (mode === "all") return null;

    if (mode === "specific") {
      var d = parseDate(f.specificDate);
      if (!d) return null;
      return { start: startOfDay(d), end: endOfDay(d), label: "تاريخ: " + formatDateAr(d) };
    }

    if (mode === "dayMonthYear") {
      var day = Number(f.day);
      var month = Number(f.month);
      var year = Number(f.year);
      if (!day || !month || !year) return null;
      var dt = new Date(year, month - 1, day);
      if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null; // invalid (e.g. Feb 30)
      return { start: startOfDay(dt), end: endOfDay(dt), label: "اليوم: " + formatDateAr(dt) };
    }

    if (mode === "month") {
      var m = Number(f.month);
      var y = Number(f.year);
      if (!m || !y) return null;
      var ms = new Date(y, m - 1, 1);
      var me = new Date(y, m, 0);
      var monthNames = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
      return { start: startOfDay(ms), end: endOfDay(me), label: "شهر: " + monthNames[m - 1] + " " + y };
    }

    if (mode === "year") {
      var yy = Number(f.year);
      if (!yy) return null;
      return { start: startOfYear(new Date(yy, 0, 1)), end: endOfYear(new Date(yy, 0, 1)), label: "سنة: " + yy };
    }

    if (mode === "range") {
      var s = parseDate(f.rangeStart);
      var e = parseDate(f.rangeEnd);
      if (!s && !e) return null;
      if (s && !e) return { start: startOfDay(s), end: endOfDay(s), label: "من: " + formatDateAr(s) };
      if (!s && e) return { start: startOfDay(e), end: endOfDay(e), label: "إلى: " + formatDateAr(e) };
      if (s > e) return { invalid: true, label: "نطاق تاريخ غير صالح" };
      return { start: startOfDay(s), end: endOfDay(e), label: "من " + formatDateAr(s) + " إلى " + formatDateAr(e) };
    }

    return null;
  }

  function matchesDateFilter(tx) {
    var range = getActiveRange();
    if (!range) return true;
    if (range.invalid) return false;
    var d = parseDate(tx.date);
    if (!d) return false;
    var t = d.getTime();
    return t >= range.start.getTime() && t <= range.end.getTime();
  }

  function matchesTypeFilter(tx) {
    if (state.filters.type === "all") return true;
    return tx.type === state.filters.type;
  }

  function matchesSearch(tx) {
    var q = String(state.filters.search || "").trim().toLowerCase();
    if (!q) return true;
    var hay = [
      tx.id, tx.description, tx.client, tx.caseNumber, tx.notes, tx.phone,
      getTypeLabel(tx.type), getPaymentMethodLabel(tx.paymentMethod), formatDateAr(tx.date), String(tx.amount)
    ].join(" ").toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function getFilteredTransactions() {
    var list = state.transactions.filter(function (tx) {
      return matchesDateFilter(tx) && matchesTypeFilter(tx) && matchesSearch(tx);
    });

    list.sort(function (a, b) {
      switch (state.filters.sort) {
        case "date_asc":
          return (parseDate(a.date) - parseDate(b.date)) || String(a.id).localeCompare(String(b.id));
        case "amount_desc":
          return (Number(b.amount) - Number(a.amount)) || (parseDate(b.date) - parseDate(a.date));
        case "amount_asc":
          return (Number(a.amount) - Number(b.amount)) || (parseDate(b.date) - parseDate(a.date));
        case "date_desc":
        default:
          return (parseDate(b.date) - parseDate(a.date)) || String(b.id).localeCompare(String(a.id));
      }
    });

    return list;
  }
  /* ---------- Summary ---------- */
  function computeSummary(list) {
    if (STORE && typeof STORE.computeSummary === "function") {
      return STORE.computeSummary(list);
    }
    var income = 0;
    var expense = 0;
    (Array.isArray(list) ? list : []).forEach(function (tx) {
      if (!isValidStoredTransaction(tx)) return;
      var amt = Number(tx.amount) || 0;
      if (tx.type === "income") income += amt;
      else if (tx.type === "expense") expense += amt;
    });
    return {
      income: income,
      expense: expense,
      profit: income - expense,
      balance: income - expense,
      count: (Array.isArray(list) ? list : []).filter(isValidStoredTransaction).length
    };
  }

  function renderSummary() {
    var list = getFilteredTransactions();
    var s = computeSummary(list);
    setText("sumIncome", formatMoney(s.income));
    setText("sumExpense", formatMoney(s.expense));
    setText("sumProfit", formatMoney(s.profit));
    setText("sumBalance", formatMoney(s.balance));

    setText("sumIncomeCount", s.count + " عملية");
    setText("sumExpenseCount", s.count + " عملية");
    setText("sumProfitStatus", s.profit >= 0 ? "وضع إيجابي" : "وضع سلبي");
    setText("sumBalanceStatus", s.balance >= 0 ? "رصيد متاح" : "عجز");

    setIndicator("sumProfitIndicator", s.profit);
    setIndicator("sumBalanceIndicator", s.balance);
    setIndicator("sumIncomeIndicator", s.income, true);
    setIndicator("sumExpenseIndicator", s.expense, false, true);

    // Range label
    var range = getActiveRange();
    var label = "كل العمليات";
    if (range && range.invalid) label = "نطاق تاريخ غير صالح";
    else if (range && range.label) label = range.label;
    setText("activeRangeLabel", label);
    setText("resultsBadge", list.length + " نتيجة");
  }

  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = value;
  }

  function setIndicator(id, value, alwaysPositive, isExpense) {
    var el = $(id);
    if (!el) return;
    el.className = "fin-card-indicator " + (alwaysPositive ? "positive" : (isExpense ? (value > 0 ? "negative" : "neutral") : (value > 0 ? "positive" : (value < 0 ? "negative" : "neutral"))));
    var icon = "remove";
    var text = "لا يوجد تغيير";
    if (alwaysPositive) {
      icon = "trending_up";
      text = value > 0 ? "إجمالي وارد" : "لا توجد إيرادات";
    } else if (isExpense) {
      icon = value > 0 ? "trending_down" : "remove";
      text = value > 0 ? "إجمالي صادر" : "لا توجد مصروفات";
    } else {
      if (value > 0) { icon = "trending_up"; text = "موجب"; }
      else if (value < 0) { icon = "trending_down"; text = "سالب"; }
      else { icon = "remove"; text = "متوازن"; }
    }
    el.innerHTML = '<span class="material-symbols-outlined">' + icon + '</span><span>' + escapeHtml(text) + '</span>';
  }

  /* ---------- Table ---------- */
  function renderTable() {
    var filtered = getFilteredTransactions();
    var total = filtered.length;
    var pageSize = state.pagination.pageSize;
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    state.pagination.page = clamp(state.pagination.page, 1, totalPages);
    var start = (state.pagination.page - 1) * pageSize;
    var pageItems = filtered.slice(start, start + pageSize);

    var tbody = $("txTableBody");
    if (!tbody) return;

    if (pageItems.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8">' +
        '<div class="fin-empty">' +
          '<div class="fin-empty-icon"><span class="material-symbols-outlined">receipt_long</span></div>' +
          '<h3>لا توجد معاملات</h3>' +
          '<p>لم يتم العثور على معاملات مطابقة للفلاتر المحددة.</p>' +
        '</div>' +
      '</td></tr>';
    } else {
      tbody.innerHTML = pageItems.map(function (tx) {
        var typeClass = tx.type === "income" ? "income" : "expense";
        var amountPrefix = tx.type === "income" ? "+" : "-";
        return '<tr>' +
          '<td><span class="fin-id">' + escapeHtml(tx.id) + '</span></td>' +
          '<td><div class="fin-desc" title="' + escapeHtml(tx.description) + '">' + escapeHtml(tx.description || "-") + '</div>' +
            (tx.client ? '<div class="fin-muted" style="font-size:.75rem;margin-top:2px;">' + escapeHtml(tx.client) + '</div>' : '') +
          '</td>' +
          '<td><span class="fin-type-badge ' + typeClass + '"><span class="dot"></span>' + escapeHtml(getTypeLabel(tx.type)) + '</span></td>' +
          '<td><span class="fin-amount ' + typeClass + '">' + amountPrefix + ' ' + formatMoney(tx.amount) + ' <small>ج.م</small></span></td>' +
          '<td>' + escapeHtml(formatDateAr(tx.date)) + '</td>' +
          '<td>' + escapeHtml(getPaymentMethodLabel(tx.paymentMethod)) + '</td>' +
          '<td>' + escapeHtml(tx.caseNumber || "-") + '</td>' +
          '<td>' +
            '<div class="fin-actions">' +
              '<button type="button" class="fin-action-btn view" data-action="view" data-id="' + escapeHtml(tx.id) + '" title="عرض التفاصيل" aria-label="عرض التفاصيل"><span class="material-symbols-outlined">visibility</span></button>' +
              '<button type="button" class="fin-action-btn edit" data-action="edit" data-id="' + escapeHtml(tx.id) + '" title="تعديل" aria-label="تعديل"><span class="material-symbols-outlined">edit</span></button>' +
              '<button type="button" class="fin-action-btn delete" data-action="delete" data-id="' + escapeHtml(tx.id) + '" title="حذف" aria-label="حذف"><span class="material-symbols-outlined">delete</span></button>' +
            '</div>' +
          '</td>' +
        '</tr>';
      }).join("");
    }

    setText("paginationInfo", "عرض " + (total === 0 ? 0 : (start + 1)) + "–" + Math.min(start + pageSize, total) + " من " + total + " معاملة");
    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    var container = $("paginationControls");
    if (!container) return;
    var page = state.pagination.page;
    var html = '';
    html += '<button type="button" class="fin-page-btn" data-page="prev" ' + (page <= 1 ? 'disabled' : '') + ' aria-label="السابق"><span class="material-symbols-outlined" style="font-size:18px">chevron_right</span></button>';

    var pages = buildPageList(page, totalPages);
    pages.forEach(function (p) {
      if (p === "...") {
        html += '<span class="fin-page-ellipsis">…</span>';
      } else {
        html += '<button type="button" class="fin-page-btn ' + (p === page ? 'active' : '') + '" data-page="' + p + '">' + p + '</button>';
      }
    });

    html += '<button type="button" class="fin-page-btn" data-page="next" ' + (page >= totalPages ? 'disabled' : '') + ' aria-label="التالي"><span class="material-symbols-outlined" style="font-size:18px">chevron_left</span></button>';
    container.innerHTML = html;
  }

  function buildPageList(current, total) {
    if (total <= 7) {
      var arr = [];
      for (var i = 1; i <= total; i++) arr.push(i);
      return arr;
    }
    var pages = [1];
    var left = Math.max(2, current - 1);
    var right = Math.min(total - 1, current + 1);
    if (left > 2) pages.push("...");
    for (var p = left; p <= right; p++) pages.push(p);
    if (right < total - 1) pages.push("...");
    pages.push(total);
    return pages;
  }
  /* ---------- Charts ---------- */
  function getMonthlyAggregation(list) {
    var map = {};
    list.forEach(function (tx) {
      var d = parseDate(tx.date);
      if (!d) return;
      var key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      if (!map[key]) {
        map[key] = { key: key, year: d.getFullYear(), month: d.getMonth() + 1, income: 0, expense: 0 };
      }
      var amt = Number(tx.amount) || 0;
      if (tx.type === "income") map[key].income += amt;
      else map[key].expense += amt;
    });
    var arr = Object.keys(map).map(function (k) { return map[k]; });
    arr.sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : 0; });
    return arr;
  }

  function monthLabelShort(year, month) {
    var names = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
    return names[month - 1] + " " + String(year).slice(-2);
  }

  function renderCharts() {
    var list = getFilteredTransactions();
    var agg = getMonthlyAggregation(list);
    renderIncomeExpenseChart(agg);
    renderProfitChart(agg);
  }

  function setupCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var width = Math.max(300, Math.floor(rect.width));
    var height = Math.max(260, Math.floor(rect.height));
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, width: width, height: height };
  }

  function clearChartMessage(canvas, hasData) {
    var wrap = canvas.parentElement;
    if (!wrap) return;
    var msg = wrap.querySelector(".fin-chart-empty");
    if (!hasData) {
      if (!msg) {
        msg = document.createElement("div");
        msg.className = "fin-chart-empty";
        msg.textContent = "لا توجد بيانات لعرضها";
        wrap.appendChild(msg);
      }
      msg.style.display = "flex";
    } else if (msg) {
      msg.style.display = "none";
    }
  }

  function drawAxes(ctx, width, height, padding, maxValue, ticks) {
    var plotW = width - padding.left - padding.right;
    var plotH = height - padding.top - padding.bottom;
    ctx.save();
    ctx.strokeStyle = "#e2e8f0";
    ctx.fillStyle = "#64748b";
    ctx.lineWidth = 1;
    ctx.font = "12px Cairo, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    for (var i = 0; i <= ticks; i++) {
      var v = (maxValue / ticks) * i;
      var y = padding.top + plotH - (v / maxValue) * plotH;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.strokeStyle = i === 0 ? "#cbd5e1" : "#edf2f7";
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(formatCompact(v), 4, y);
    }
    ctx.restore();
    return { plotW: plotW, plotH: plotH };
  }

  function formatCompact(v) {
    var n = Number(v) || 0;
    if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (Math.abs(n) >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return String(Math.round(n));
  }

  function renderIncomeExpenseChart(agg) {
    var canvas = $("incomeExpenseChart");
    if (!canvas) return;
    var hasData = agg.length > 0 && agg.some(function (a) { return a.income > 0 || a.expense > 0; });
    clearChartMessage(canvas, hasData);
    var s = setupCanvas(canvas);
    var ctx = s.ctx, width = s.width, height = s.height;
    ctx.clearRect(0, 0, width, height);

    var padding = { top: 20, right: 20, bottom: 44, left: 50 };
    var maxValue = 1;
    agg.forEach(function (a) { maxValue = Math.max(maxValue, a.income, a.expense); });
    maxValue = niceMax(maxValue);
    var p = drawAxes(ctx, width, height, padding, maxValue, 4);
    if (agg.length === 0) {
      agg = getEmptyMonths();
    }

    var n = agg.length;
    var groupW = p.plotW / n;
    var barW = Math.min(28, Math.max(6, (groupW - 16) / 2));
    var gap = Math.min(8, barW * 0.3);

    agg.forEach(function (a, i) {
      var cx = padding.left + i * groupW + groupW / 2;
      var incomeH = (a.income / maxValue) * p.plotH;
      var expenseH = (a.expense / maxValue) * p.plotH;
      var baseY = padding.top + p.plotH;

      // income
      ctx.fillStyle = "#34c759";
      roundRect(ctx, cx - barW - gap / 2, baseY - incomeH, barW, Math.max(0, incomeH), 6);
      ctx.fill();

      // expense
      ctx.fillStyle = "#f87171";
      roundRect(ctx, cx + gap / 2, baseY - expenseH, barW, Math.max(0, expenseH), 6);
      ctx.fill();

      // label
      ctx.save();
      ctx.fillStyle = "#64748b";
      ctx.font = "11px Cairo, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(monthLabelShort(a.year, a.month), cx, baseY + 8);
      ctx.restore();
    });
  }

  function renderProfitChart(agg) {
    var canvas = $("profitChart");
    if (!canvas) return;
    var hasData = agg.length > 0;
    clearChartMessage(canvas, hasData);
    var s = setupCanvas(canvas);
    var ctx = s.ctx, width = s.width, height = s.height;
    ctx.clearRect(0, 0, width, height);

    var padding = { top: 20, right: 20, bottom: 44, left: 55 };
    var values = agg.map(function (a) { return a.income - a.expense; });
    var maxAbs = 1;
    values.forEach(function (v) { maxAbs = Math.max(maxAbs, Math.abs(v)); });
    maxAbs = niceMax(maxAbs);

    // symmetric axis around zero
    var maxValue = maxAbs;
    var minValue = -maxAbs;
    var plotW = width - padding.left - padding.right;
    var plotH = height - padding.top - padding.bottom;

    function yFor(v) {
      var ratio = (v - minValue) / (maxValue - minValue || 1);
      return padding.top + plotH - ratio * plotH;
    }

    // grid
    ctx.save();
    ctx.font = "12px Cairo, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var ticks = 4;
    for (var i = 0; i <= ticks; i++) {
      var v = minValue + ((maxValue - minValue) / ticks) * i;
      var y = yFor(v);
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.strokeStyle = Math.abs(v) < 0.001 ? "#94a3b8" : "#edf2f7";
      ctx.lineWidth = Math.abs(v) < 0.001 ? 1.2 : 1;
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(formatCompact(v), 4, y);
    }
    ctx.restore();

    if (agg.length === 0) agg = getEmptyMonths();
    var n = agg.length;
    var groupW = plotW / n;
    var barW = Math.min(36, Math.max(8, groupW - 16));
    var zeroY = yFor(0);

    agg.forEach(function (a, i) {
      var profit = a.income - a.expense;
      var cx = padding.left + i * groupW + groupW / 2;
      var y = yFor(profit);
      var top = Math.min(y, zeroY);
      var h = Math.abs(zeroY - y);
      ctx.fillStyle = profit >= 0 ? "#3b82f6" : "#ef4444";
      roundRect(ctx, cx - barW / 2, top, barW, Math.max(0, h), 6);
      ctx.fill();

      ctx.save();
      ctx.fillStyle = "#64748b";
      ctx.font = "11px Cairo, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(monthLabelShort(a.year, a.month), cx, padding.top + plotH + 8);
      ctx.restore();
    });
  }

  function niceMax(value) {
    var v = Math.max(1, Number(value) || 0);
    var pow = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / pow;
    var nice;
    if (n <= 1) nice = 1;
    else if (n <= 2) nice = 2;
    else if (n <= 5) nice = 5;
    else nice = 10;
    return nice * pow;
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function getEmptyMonths() {
    var now = new Date();
    var year = now.getFullYear();
    var arr = [];
    for (var m = 1; m <= 6; m++) {
      arr.push({ key: year + "-" + String(m).padStart(2, "0"), year: year, month: m, income: 0, expense: 0 });
    }
    return arr;
  }
  /* ---------- UI State / Filters ---------- */
  function setQuickFilter(quick) {
    var now = new Date();
    state.filters.quick = quick;
    switch (quick) {
      case "today":
        state.filters.mode = "specific";
        state.filters.specificDate = toISODate(now);
        break;
      case "yesterday":
        state.filters.mode = "specific";
        state.filters.specificDate = toISODate(addDays(now, -1));
        break;
      case "week":
        state.filters.mode = "range";
        state.filters.rangeStart = toISODate(startOfWeek(now));
        state.filters.rangeEnd = toISODate(endOfWeek(now));
        break;
      case "month":
        state.filters.mode = "month";
        state.filters.month = String(now.getMonth() + 1);
        state.filters.year = String(now.getFullYear());
        break;
      case "lastMonth":
        var last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        state.filters.mode = "month";
        state.filters.month = String(last.getMonth() + 1);
        state.filters.year = String(last.getFullYear());
        break;
      case "year":
        state.filters.mode = "year";
        state.filters.year = String(now.getFullYear());
        break;
      case "all":
      default:
        state.filters.mode = "all";
        state.filters.quick = "all";
        break;
    }
    syncFilterControls();
    state.pagination.page = 1;
    renderAll();
  }

  function syncFilterControls() {
    var modeEl = $("filterMode");
    if (modeEl) modeEl.value = state.filters.mode;

    setVal("filterSpecificDate", state.filters.specificDate);
    setVal("filterDay", state.filters.day);
    setVal("filterMonth", state.filters.month);
    setVal("filterYear", state.filters.year);
    setVal("filterRangeStart", state.filters.rangeStart);
    setVal("filterRangeEnd", state.filters.rangeEnd);
    setVal("filterType", state.filters.type);
    setVal("filterSearch", state.filters.search);
    setVal("filterSort", state.filters.sort);

    updateModeVisibility();
    updateQuickChips();
  }

  function setVal(id, value) {
    var el = $(id);
    if (el) el.value = value == null ? "" : value;
  }

  function updateQuickChips() {
    var chips = document.querySelectorAll("[data-quick-filter]");
    chips.forEach(function (chip) {
      var q = chip.getAttribute("data-quick-filter");
      chip.classList.toggle("active", q === state.filters.quick);
    });
  }

  function updateModeVisibility() {
    var mode = state.filters.mode;
    showGroup("groupSpecificDate", mode === "specific");
    showGroup("groupDay", mode === "dayMonthYear");
    showGroup("groupMonth", mode === "month" || mode === "dayMonthYear");
    showGroup("groupYear", mode === "year" || mode === "month" || mode === "dayMonthYear");
    showGroup("groupRangeStart", mode === "range");
    showGroup("groupRangeEnd", mode === "range");

    // For month/year modes, make sure year/month are populated
    if ((mode === "month" || mode === "dayMonthYear") && !state.filters.month) {
      state.filters.month = String(new Date().getMonth() + 1);
      setVal("filterMonth", state.filters.month);
    }
    if ((mode === "year" || mode === "month" || mode === "dayMonthYear") && !state.filters.year) {
      state.filters.year = String(new Date().getFullYear());
      setVal("filterYear", state.filters.year);
    }
    if (mode === "dayMonthYear" && !state.filters.day) {
      state.filters.day = String(new Date().getDate());
      setVal("filterDay", state.filters.day);
    }
  }

  function showGroup(id, show) {
    var el = $(id);
    if (el) el.classList.toggle("hidden", !show);
  }

  function onFilterChanged() {
    state.filters.quick = detectQuickMatch();
    state.pagination.page = 1;
    updateQuickChips();
    renderAll();
  }

  function detectQuickMatch() {
    var f = state.filters;
    var now = new Date();
    if (f.mode === "all") return "all";
    if (f.mode === "specific" && f.specificDate === toISODate(now)) return "today";
    if (f.mode === "specific" && f.specificDate === toISODate(addDays(now, -1))) return "yesterday";
    if (f.mode === "range" && f.rangeStart === toISODate(startOfWeek(now)) && f.rangeEnd === toISODate(endOfWeek(now))) return "week";
    if (f.mode === "month" && Number(f.month) === (now.getMonth() + 1) && Number(f.year) === now.getFullYear()) return "month";
    var last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    if (f.mode === "month" && Number(f.month) === (last.getMonth() + 1) && Number(f.year) === last.getFullYear()) return "lastMonth";
    if (f.mode === "year" && Number(f.year) === now.getFullYear()) return "year";
    return "";
  }

  function resetFilters() {
    state.filters = {
      quick: "all",
      mode: "all",
      specificDate: "",
      day: "",
      month: "",
      year: "",
      rangeStart: "",
      rangeEnd: "",
      type: "all",
      search: "",
      sort: "date_desc"
    };
    state.pagination.page = 1;
    syncFilterControls();
    renderAll();
  }
  /* ---------- Modal / CRUD ---------- */
  function openModal(tx, mode) {
    state.editingId = tx ? tx.id : null;
    var isEdit = !!tx;
    setText("txModalTitle", isEdit ? "تعديل المعاملة" : "إضافة معاملة جديدة");
    setText("txModalSubtitle", isEdit ? "قم بتعديل بيانات المعاملة المالية ثم احفظ التغييرات." : "أدخل بيانات المعاملة المالية بدقة ليتم حفظها في السجل.");

    $("txId").value = tx ? tx.id : "";
    $("txType").value = tx ? tx.type : (mode === "expense" ? "expense" : "income");
    $("txDescription").value = tx ? tx.description : "";
    $("txAmount").value = tx ? tx.amount : "";
    $("txDate").value = tx ? tx.date : todayISO();
    $("txPaymentMethod").value = tx ? tx.paymentMethod : "cash";
    $("txClient").value = tx ? tx.client : "";
    $("txCaseNumber").value = tx ? tx.caseNumber : "";
    $("txNotes").value = tx ? tx.notes : "";

    clearFormErrors();
    showOverlay("txModalOverlay");
  }

  function closeModal() {
    hideOverlay("txModalOverlay");
    state.editingId = null;
    clearFormErrors();
  }

  function openDetails(tx) {
    if (!tx) return;
    setText("detailId", tx.id);
    setText("detailDescription", tx.description || "-");
    setText("detailType", getTypeLabel(tx.type));
    var typeEl = $("detailType");
    if (typeEl) typeEl.className = "fin-detail-value " + (tx.type === "income" ? "income" : "expense");
    setText("detailAmount", formatMoney(tx.amount) + " ج.م");
    var amtEl = $("detailAmount");
    if (amtEl) amtEl.className = "fin-detail-value " + (tx.type === "income" ? "income" : "expense");
    setText("detailDate", formatDateAr(tx.date));
    setText("detailPayment", getPaymentMethodLabel(tx.paymentMethod));
    setText("detailClient", tx.client || "-");
    setText("detailCase", tx.caseNumber || "-");
    setText("detailNotes", tx.notes || "-");
    setText("detailCreated", tx.createdAt ? formatDateAr(tx.createdAt.slice(0,10)) + " " + (tx.createdAt.slice(11,16) || "") : "-");

    var editBtn = $("detailEditBtn");
    if (editBtn) {
      editBtn.onclick = function () {
        hideOverlay("detailsOverlay");
        openModal(tx, tx.type);
      };
    }
    showOverlay("detailsOverlay");
  }

  function showOverlay(id) {
    var el = $(id);
    if (!el) return;
    el.classList.add("show");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function hideOverlay(id) {
    var el = $(id);
    if (!el) return;
    el.classList.remove("show");
    el.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".fin-modal-overlay.show")) {
      document.body.classList.remove("modal-open");
    }
  }

  function clearFormErrors() {
    var fields = ["txType", "txDescription", "txAmount", "txDate", "txPaymentMethod"];
    fields.forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("error");
      var err = $(id + "Error");
      if (err) err.textContent = "";
    });
  }

  function showFieldError(id, msg) {
    var el = $(id);
    if (el) el.classList.add("error");
    var err = $(id + "Error");
    if (err) err.textContent = msg;
  }

  function validateForm() {
    clearFormErrors();
    var valid = true;
    var type = $("txType").value;
    var description = $("txDescription").value.trim();
    var amountRaw = $("txAmount").value;
    var amount = Number(amountRaw);
    var date = $("txDate").value;
    var paymentMethod = $("txPaymentMethod").value;

    if (!type || (type !== "income" && type !== "expense")) {
      showFieldError("txType", "يرجى اختيار نوع المعاملة.");
      valid = false;
    }
    if (!description) {
      showFieldError("txDescription", "يرجى إدخال وصف المعاملة.");
      valid = false;
    } else if (description.length < 3) {
      showFieldError("txDescription", "الوصف قصير جدًا. أدخل وصفًا أوضح.");
      valid = false;
    }
    if (amountRaw === "" || amountRaw === null || amountRaw === undefined) {
      showFieldError("txAmount", "يرجى إدخال المبلغ.");
      valid = false;
    } else if (!isFinite(amount) || amount <= 0) {
      showFieldError("txAmount", "يجب أن يكون المبلغ رقمًا أكبر من صفر.");
      valid = false;
    }
    if (!date) {
      showFieldError("txDate", "يرجى اختيار تاريخ المعاملة.");
      valid = false;
    } else if (!isValidDateStr(date)) {
      showFieldError("txDate", "تاريخ غير صالح. يرجى اختيار تاريخ صحيح.");
      valid = false;
    }
    if (!paymentMethod) {
      showFieldError("txPaymentMethod", "يرجى اختيار طريقة الدفع.");
      valid = false;
    }

    return valid;
  }

  function collectFormData() {
    return {
      type: $("txType").value,
      description: $("txDescription").value.trim(),
      amount: Number($("txAmount").value),
      date: normalizeDate($("txDate").value),
      paymentMethod: $("txPaymentMethod").value,
      client: $("txClient").value.trim(),
      caseNumber: $("txCaseNumber").value.trim(),
      notes: $("txNotes").value.trim()
    };
  }

  function saveTransaction(e) {
    e.preventDefault();
    if (!validateForm()) {
      showToast("error", "خطأ في البيانات", "يرجى مراجعة الحقول المطلوبة وتصحيحها.");
      return;
    }
    var data = collectFormData();
    var now = new Date().toISOString();

    if (state.editingId) {
      var idx = state.transactions.findIndex(function (t) { return t.id === state.editingId; });
      if (idx === -1) {
        showToast("error", "تعذر الحفظ", "لم يتم العثور على المعاملة.");
        return;
      }
      state.transactions[idx] = Object.assign({}, state.transactions[idx], data, { updatedAt: now });
      persist();
      closeModal();
      renderAll();
      showToast("success", "تم التحديث", "تم تعديل المعاملة بنجاح.");
    } else {
      var tx = Object.assign({
        id: generateUniqueId(),
        createdAt: now,
        updatedAt: now
      }, data);
      state.transactions.push(tx);
      persist();
      closeModal();
      renderAll();
      showToast("success", "تمت الإضافة", "تم حفظ المعاملة المالية بنجاح.");
    }
  }

  function deleteTransaction(id) {
    var tx = state.transactions.find(function (t) { return t.id === id; });
    if (!tx) return;
    var ok = window.confirm("هل أنت متأكد من حذف هذه المعاملة؟\n\n" + (tx.description || tx.id) + "\nلا يمكن التراجع عن هذا الإجراء.");
    if (!ok) return;
    state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
    persist();
    renderAll();
    showToast("success", "تم الحذف", "تم حذف المعاملة بنجاح.");
  }
  /* ---------- Toast ---------- */
  function showToast(type, title, msg) {
    var container = $("toastContainer");
    if (!container) return;
    var el = document.createElement("div");
    el.className = "fin-toast " + (type || "info");
    var icon = type === "success" ? "check_circle" : type === "error" ? "error" : "info";
    el.innerHTML =
      '<div class="fin-toast-icon"><span class="material-symbols-outlined">' + icon + '</span></div>' +
      '<div class="fin-toast-content">' +
        '<span class="fin-toast-title">' + escapeHtml(title || "") + '</span>' +
        '<span class="fin-toast-msg">' + escapeHtml(msg || "") + '</span>' +
      '</div>';
    container.appendChild(el);
    setTimeout(function () {
      el.classList.add("hide");
      setTimeout(function () { el.remove(); }, 220);
    }, 3200);
  }

  /* ---------- Export / Print ---------- */
  function exportExcel() {
    var list = getFilteredTransactions();
    if (list.length === 0) {
      showToast("info", "لا توجد بيانات", "لا توجد معاملات لتصديرها ضمن الفلاتر الحالية.");
      return;
    }
    var headers = ["رقم المعاملة", "الوصف", "النوع", "المبلغ", "التاريخ", "طريقة الدفع", "العميل", "رقم القضية", "ملاحظات"];
    var rows = list.map(function (tx) {
      return [
        tx.id,
        tx.description,
        getTypeLabel(tx.type),
        Number(tx.amount).toFixed(2),
        formatDateAr(tx.date),
        getPaymentMethodLabel(tx.paymentMethod),
        tx.client || "",
        tx.caseNumber || "",
        tx.notes || ""
      ];
    });

    var table = '<table border="1" dir="rtl"><thead><tr>' +
      headers.map(function (h) { return '<th style="background:#e2e8f0">' + escapeHtml(h) + '</th>'; }).join("") +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (v) { return '<td>' + escapeHtml(String(v)) + '</td>'; }).join("") + '</tr>';
      }).join("") +
      '</tbody></table>';

    var html = '<html><head><meta charset="UTF-8"></head><body>' + table + '</body></html>';
    var blob = new Blob(["\ufeff", html], { type: "application/vnd.ms-excel" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mizan-finance-report.xls";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    showToast("success", "تم التصدير", "تم تصدير التقرير المالي بنجاح.");
  }

  function printReport() {
    window.print();
  }

  /* ---------- Select Population ---------- */
  function populateDateSelects() {
    var monthSelect = $("filterMonth");
    var yearSelect = $("filterYear");
    var daySelect = $("filterDay");
    var monthNames = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];

    if (monthSelect && monthSelect.options.length === 0) {
      monthSelect.innerHTML = '<option value="">الشهر</option>' + monthNames.map(function (m, i) {
        return '<option value="' + (i + 1) + '">' + m + '</option>';
      }).join("");
    }

    if (yearSelect && yearSelect.options.length === 0) {
      var currentYear = new Date().getFullYear();
      var minYear = currentYear - 10;
      var maxYear = currentYear + 5;
      // Extend based on data
      state.transactions.forEach(function (tx) {
        var d = parseDate(tx.date);
        if (d) {
          minYear = Math.min(minYear, d.getFullYear());
          maxYear = Math.max(maxYear, d.getFullYear());
        }
      });
      var html = '<option value="">السنة</option>';
      for (var y = maxYear; y >= minYear; y--) {
        html += '<option value="' + y + '">' + y + '</option>';
      }
      yearSelect.innerHTML = html;
    }

    if (daySelect && daySelect.options.length === 0) {
      var dhtml = '<option value="">اليوم</option>';
      for (var d = 1; d <= 31; d++) {
        dhtml += '<option value="' + d + '">' + d + '</option>';
      }
      daySelect.innerHTML = dhtml;
    }
  }

  /* ---------- Render All ---------- */
  function renderAll() {
    renderSummary();
    renderTable();
    renderCharts();
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    var addIncomeBtn = $("addIncomeBtn");
    var addExpenseBtn = $("addExpenseBtn");
    if (addIncomeBtn) addIncomeBtn.addEventListener("click", function () { openModal(null, "income"); });
    if (addExpenseBtn) addExpenseBtn.addEventListener("click", function () { openModal(null, "expense"); });

    var closeBtn = $("closeTxModal");
    var cancelBtn = $("cancelTxModal");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

    var form = $("txForm");
    if (form) form.addEventListener("submit", saveTransaction);

    var overlay = $("txModalOverlay");
    if (overlay) overlay.addEventListener("click", function (e) { if (e.target === overlay) closeModal(); });

    var detailsOverlay = $("detailsOverlay");
    if (detailsOverlay) detailsOverlay.addEventListener("click", function (e) { if (e.target === detailsOverlay) hideOverlay("detailsOverlay"); });
    var closeDetails = $("closeDetailsModal");
    if (closeDetails) closeDetails.addEventListener("click", function () { hideOverlay("detailsOverlay"); });
    var closeDetails2 = $("closeDetailsBtn");
    if (closeDetails2) closeDetails2.addEventListener("click", function () { hideOverlay("detailsOverlay"); });

    // Quick filters
    document.querySelectorAll("[data-quick-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setQuickFilter(btn.getAttribute("data-quick-filter"));
      });
    });

    // Filter mode
    var modeEl = $("filterMode");
    if (modeEl) modeEl.addEventListener("change", function () {
      state.filters.mode = modeEl.value;
      // sensible defaults
      var now = new Date();
      if (state.filters.mode === "specific" && !state.filters.specificDate) state.filters.specificDate = toISODate(now);
      if ((state.filters.mode === "month" || state.filters.mode === "dayMonthYear") && !state.filters.month) state.filters.month = String(now.getMonth() + 1);
      if ((state.filters.mode === "year" || state.filters.mode === "month" || state.filters.mode === "dayMonthYear") && !state.filters.year) state.filters.year = String(now.getFullYear());
      if (state.filters.mode === "dayMonthYear" && !state.filters.day) state.filters.day = String(now.getDate());
      if (state.filters.mode === "range" && !state.filters.rangeStart && !state.filters.rangeEnd) {
        state.filters.rangeStart = toISODate(startOfMonth(now));
        state.filters.rangeEnd = toISODate(endOfMonth(now));
      }
      updateModeVisibility();
      syncFilterControls();
      onFilterChanged();
    });

    // Date filter inputs
    ["filterSpecificDate","filterDay","filterMonth","filterYear","filterRangeStart","filterRangeEnd"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("change", function () {
        var field = id.replace("filter", "");
        field = field.charAt(0).toLowerCase() + field.slice(1);
        state.filters[field] = el.value;
        // Validate range
        if (state.filters.mode === "range") {
          var s = parseDate(state.filters.rangeStart);
          var e = parseDate(state.filters.rangeEnd);
          if (s && e && s > e) {
            // auto-swap? better show warning and don't crash
            showToast("error", "نطاق غير صالح", "تاريخ البداية يجب أن يكون قبل تاريخ النهاية.");
          }
        }
        // Validate day/month/year combo
        if (state.filters.mode === "dayMonthYear") {
          var dd = Number(state.filters.day);
          var mm = Number(state.filters.month);
          var yy = Number(state.filters.year);
          if (dd && mm && yy) {
            var dt = new Date(yy, mm - 1, dd);
            if (dt.getFullYear() !== yy || dt.getMonth() !== mm - 1 || dt.getDate() !== dd) {
              showToast("error", "تاريخ غير صالح", "اليوم المحدد غير موجود في هذا الشهر. يرجى التحقق من التاريخ.");
            }
          }
        }
        onFilterChanged();
      });
    });

    // Type filter
    var typeEl = $("filterType");
    if (typeEl) typeEl.addEventListener("change", function () {
      state.filters.type = typeEl.value;
      state.pagination.page = 1;
      renderAll();
    });

    // Sort
    var sortEl = $("filterSort");
    if (sortEl) sortEl.addEventListener("change", function () {
      state.filters.sort = sortEl.value;
      state.pagination.page = 1;
      renderAll();
    });

    // Search
    var searchEl = $("filterSearch");
    if (searchEl) searchEl.addEventListener("input", debounce(function () {
      state.filters.search = searchEl.value;
      state.pagination.page = 1;
      renderAll();
    }, 250));

    // Reset
    var resetBtn = $("resetFiltersBtn");
    if (resetBtn) resetBtn.addEventListener("click", resetFilters);

    // Pagination
    var pag = $("paginationControls");
    if (pag) pag.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-page]");
      if (!btn) return;
      var val = btn.getAttribute("data-page");
      var total = Math.max(1, Math.ceil(getFilteredTransactions().length / state.pagination.pageSize));
      if (val === "prev") state.pagination.page = Math.max(1, state.pagination.page - 1);
      else if (val === "next") state.pagination.page = Math.min(total, state.pagination.page + 1);
      else state.pagination.page = Number(val) || 1;
      renderTable();
      var panel = $("transactionsPanel");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Table actions
    var tbody = $("txTableBody");
    if (tbody) tbody.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var id = btn.getAttribute("data-id");
      var action = btn.getAttribute("data-action");
      var tx = state.transactions.find(function (t) { return t.id === id; });
      if (!tx) return;
      if (action === "view") openDetails(tx);
      else if (action === "edit") openModal(tx, tx.type);
      else if (action === "delete") deleteTransaction(id);
    });

    // Export / print
    var exportBtn = $("exportExcelBtn");
    if (exportBtn) exportBtn.addEventListener("click", exportExcel);
    var printBtn = $("printReportBtn");
    if (printBtn) printBtn.addEventListener("click", printReport);

    // Refresh
    var refreshBtn = $("refreshBtn");
    if (refreshBtn) refreshBtn.addEventListener("click", function () {
      state.transactions = loadTransactions();
      populateDateSelects();
      renderAll();
      showToast("info", "تم التحديث", "تم تحديث البيانات بنجاح.");
    });

    // Escape to close modals
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeModal();
        hideOverlay("detailsOverlay");
      }
    });

    // Resize charts
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderCharts, 150);
    });
  }
  /* ---------- Init ---------- */
  function init() {
    state.transactions = loadTransactions();
    populateDateSelects();
    // Default to all transactions
    state.filters.mode = "all";
    state.filters.quick = "all";
    syncFilterControls();
    bindEvents();
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
