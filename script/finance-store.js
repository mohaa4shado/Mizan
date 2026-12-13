(function (global) {
  "use strict";

  var STORAGE_KEY = "mizan_finance_transactions";
  var LEGACY_KEY = "ninja-financial-data";

  function safeParse(raw, fallback) {
    try { return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }

  function toISODate(d) {
    var year = d.getFullYear();
    var month = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function parseDate(value) {
    if (!value) return null;
    if (value instanceof Date) return isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
    var s = String(value).trim();
    if (!s) return null;
    var m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (m) {
      var y = Number(m[1]);
      var mo = Number(m[2]);
      var da = Number(m[3]);
      var dt = new Date(y, mo - 1, da);
      if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === da) return dt;
      return null;
    }
    var d = new Date(s);
    if (!isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return null;
  }

  function normalizeDate(value) {
    var d = parseDate(value);
    return d ? toISODate(d) : "";
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function normalizeTransaction(raw, index) {
    var t = raw && typeof raw === "object" ? raw : {};
    var type = t.type === "expense" ? "expense" : "income";
    var amount = Number(t.amount);
    if (!isFinite(amount) || amount < 0) amount = 0;
    var date = normalizeDate(t.date) || todayISO();
    var id = String(t.id || "").trim() || ("TRX-LEGACY-" + String((index || 0) + 1));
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

    // Preserve a soft-delete/cancel flag if a record ever carries one.
    var status = String(t.status || t.state || "").trim().toLowerCase();
    var deleted = t.deleted === true || t.isDeleted === true || status === "deleted" || status === "cancelled" || status === "canceled" || status === "void";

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
      updatedAt: updatedAt,
      deleted: deleted
    };
  }

  function isValidTransaction(tx) {
    if (!tx || typeof tx !== "object") return false;
    if (tx.deleted) return false;
    if (tx.type !== "income" && tx.type !== "expense") return false;
    var amount = Number(tx.amount);
    if (!isFinite(amount) || amount < 0) return false;
    if (!parseDate(tx.date)) return false;
    return true;
  }

  function loadTransactions() {
    var stored = safeParse(localStorage.getItem(STORAGE_KEY), null);
    var source = Array.isArray(stored) ? stored : null;

    if (!source) {
      var legacy = safeParse(localStorage.getItem(LEGACY_KEY), null);
      source = Array.isArray(legacy) ? legacy : [];
    }

    // Normalize and keep only valid, non-deleted records. Deduplicate by id (last write wins).
    var byId = {};
    var order = [];
    source.forEach(function (item, index) {
      var tx = normalizeTransaction(item, index);
      if (!isValidTransaction(tx)) return;
      var key = String(tx.id);
      if (!byId[key]) order.push(key);
      byId[key] = tx; // last wins
    });
    return order.map(function (k) { return byId[k]; });
  }

  /**
   * Centralized financial summary (single source of truth).
   * Total Profits = Total Revenues - Total Expenses
   */
  function computeSummary(transactions) {
    var income = 0;
    var expense = 0;
    var list = Array.isArray(transactions) ? transactions : [];
    list.forEach(function (tx) {
      if (!isValidTransaction(tx)) return;
      var amt = Number(tx.amount) || 0;
      if (tx.type === "income") income += amt;
      else if (tx.type === "expense") expense += amt;
    });
    return {
      income: income,
      expense: expense,
      profit: income - expense,
      balance: income - expense,
      count: list.filter(isValidTransaction).length
    };
  }

  function startOfDay(date) {
    var d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  // Monday-start week ranges (local time), consistent with dashboard cards.
  function getWeekRanges(now) {
    var today = startOfDay(now || new Date());
    var day = today.getDay(); // 0 Sun .. 6 Sat
    var diffToMonday = (day + 6) % 7; // Monday start
    var thisWeekStart = new Date(today);
    thisWeekStart.setDate(today.getDate() - diffToMonday);
    var thisWeekEnd = new Date(thisWeekStart);
    thisWeekEnd.setDate(thisWeekStart.getDate() + 7); // exclusive
    var prevWeekStart = new Date(thisWeekStart);
    prevWeekStart.setDate(thisWeekStart.getDate() - 7);
    var prevWeekEnd = new Date(thisWeekStart);
    return { thisWeekStart: thisWeekStart, thisWeekEnd: thisWeekEnd, prevWeekStart: prevWeekStart, prevWeekEnd: prevWeekEnd };
  }

  function inRange(date, start, endExclusive) {
    if (!date) return false;
    var t = date.getTime();
    return t >= start.getTime() && t < endExclusive.getTime();
  }

  /**
   * Dashboard profit stats derived from ALL valid transactions (source of truth).
   * - totalProfit: net profit across all recorded financial transactions
   * - thisWeekProfit / lastWeekProfit: net profit for transactions dated in each week
   */
  function getDashboardProfitStats(now) {
    var txs = loadTransactions();
    var totals = computeSummary(txs);
    var ranges = getWeekRanges(now || new Date());
    var thisWeekProfit = 0;
    var lastWeekProfit = 0;

    txs.forEach(function (tx) {
      if (!isValidTransaction(tx)) return;
      var d = parseDate(tx.date);
      if (!d) return;
      var day = startOfDay(d);
      var signed = (tx.type === "income" ? 1 : -1) * (Number(tx.amount) || 0);
      if (inRange(day, ranges.thisWeekStart, ranges.thisWeekEnd)) thisWeekProfit += signed;
      else if (inRange(day, ranges.prevWeekStart, ranges.prevWeekEnd)) lastWeekProfit += signed;
    });

    return {
      total: totals.profit,
      totalIncome: totals.income,
      totalExpense: totals.expense,
      count: totals.count,
      thisWeek: thisWeekProfit,
      lastWeek: lastWeekProfit
    };
  }

  function formatMoney(value) {
    var num = Number(value) || 0;
    try {
      return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (e) {
      return String(num.toFixed(2));
    }
  }

  global.MizanFinanceStore = {
    STORAGE_KEY: STORAGE_KEY,
    LEGACY_KEY: LEGACY_KEY,
    parseDate: parseDate,
    normalizeDate: normalizeDate,
    normalizeTransaction: normalizeTransaction,
    isValidTransaction: isValidTransaction,
    loadTransactions: loadTransactions,
    computeSummary: computeSummary,
    getWeekRanges: getWeekRanges,
    getDashboardProfitStats: getDashboardProfitStats,
    formatMoney: formatMoney
  };
})(window);
