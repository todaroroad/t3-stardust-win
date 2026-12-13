(function(){
  const LANG_KEY = "t3code:quota-ui-lang";
  const CURR_KEY = "t3code:quota-ui-currency";
  const RATE_KEY = "t3code:quota-ui-fx-rate";
  const DEFAULT_LANG = "zh";
  const DEFAULT_RATE = 7.25;

  const WINDOW_LABELS_ZH = {
    "Session": "当前会话",
    "Weekly": "每周额度",
    "Monthly": "每月额度",
    "Monthly spend": "月度消费",
    "Monthly credit limit": "月度额度上限",
    "Overall": "总配额",
    "Cursor Models": "Cursor 模型",
    "Other Models": "第三方模型",
    "Custom API": "自定义 API",
    "Go · Session": "Go · 当前会话",
    "Go · Weekly": "Go · 每周额度",
    "Go · Monthly": "Go · 每月额度",
    "5-hour window": "5小时窗口",
    "7-day window": "7天窗口",
    "5-hour reset": "5小时重置券",
    "Weekly reset": "每周重置券",
    "Full reset": "全量重置券"
  };

  function getLang() {
    try {
      const v = window.localStorage.getItem(LANG_KEY);
      if (v === "zh" || v === "en") return v;
    } catch {}
    return DEFAULT_LANG;
  }

  function getCurrency() {
    try {
      const v = window.localStorage.getItem(CURR_KEY);
      if (v === "CNY" || v === "USD") return v;
    } catch {}
    return "USD";
  }

  function getRate() {
    try {
      const raw = window.localStorage.getItem(RATE_KEY);
      if (raw !== null) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) return n;
      }
    } catch {}
    return DEFAULT_RATE;
  }

  function translateWindowLabel(label) {
    if (!label || typeof label !== "string" || getLang() !== "zh") return label;
    if (label in WINDOW_LABELS_ZH) return WINDOW_LABELS_ZH[label];
    let out = label;
    out = out.replace(/Claude\s*&\s*GPT\s*\(shared\)/gi, "Claude / GPT 共享");
    out = out.replace(/^Claude\s+and\s+GPT\s+models\b/i, "Claude / GPT 模型");
    out = out.replace(/^Gemini\s+Models\b/i, "Gemini 模型");
    out = out.replace(/^Weekly\s*·\s*/, "每周额度 · ");
    out = out.replace(/^Session\s*·\s*/, "当前会话 · ");
    out = out.replace(/\s*·\s*5-hour$/i, " · 5小时");
    out = out.replace(/\s*·\s*5h$/i, " · 5小时");
    out = out.replace(/\s*·\s*7-day$/i, " · 7天");
    out = out.replace(/\s*·\s*7d$/i, " · 7天");
    out = out.replace(/\s*·\s*Weekly$/i, " · 每周");
    out = out.replace(/\s*·\s*Monthly$/i, " · 每月");
    out = out.replace(/\s*·\s*Quota$/i, " · 配额");
    return out;
  }

  function syncDataset() {
    document.documentElement.dataset.quotaUiLang = getLang();
    document.documentElement.dataset.quotaUiCurrency = getCurrency();
  }

  function emitChange() {
    syncDataset();
    window.dispatchEvent(
      new CustomEvent("t3-quota-ui:change", {
        detail: { lang: getLang(), currency: getCurrency(), rate: getRate() }
      })
    );
  }

  function fmtDurShort(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return "";
    const zh = getLang() === "zh";
    const mins = Math.max(1, Math.round(ms / 60000));
    if (mins < 60) return zh ? mins + "分" : mins + "m";
    const hrs = Math.round(mins / 60);
    if (hrs < 48) return hrs + "h";
    const days = Math.round(hrs / 24);
    return zh ? days + "天" : days + "d";
  }

  function fmtDurLong(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return "";
    const zh = getLang() === "zh";
    const totalMins = Math.max(1, Math.round(ms / 60000));
    if (totalMins < 60) return zh ? totalMins + "分钟" : totalMins + "m";
    const totalHrs = Math.floor(totalMins / 60);
    const remMins = totalMins % 60;
    if (totalHrs < 24) {
      if (zh) return remMins > 0 ? totalHrs + "小时" + remMins + "分" : totalHrs + "小时";
      return remMins > 0 ? totalHrs + "h " + remMins + "m" : totalHrs + "h";
    }
    const days = Math.floor(totalHrs / 24);
    const remHrs = totalHrs % 24;
    if (zh) return remHrs > 0 ? days + "天" + remHrs + "小时" : days + "天";
    return remHrs > 0 ? days + "d " + remHrs + "h" : days + "d";
  }

  function inferWindowDurationMs(win, remMs) {
    if (win && Number.isFinite(win.windowDurationMs) && win.windowDurationMs > 0) return win.windowDurationMs;
    if (win && Number.isFinite(win.windowDurationMins) && win.windowDurationMins > 0) return win.windowDurationMins * 60000;
    const kind = String(win?.kind || "").toLowerCase();
    const lbl = String(win?.label || "").toLowerCase();
    if (kind === "session" || /5[- ]?hour|5h|session|会话/.test(lbl)) return 5 * 3600000;
    if (kind === "weekly" || /7[- ]?day|7d|weekly|每周/.test(lbl)) return 7 * 86400000;
    if (kind === "monthly" || /month|每月|月度/.test(lbl)) return 30 * 86400000;
    if (Number.isFinite(remMs) && remMs > 0) {
      if (remMs <= 6 * 3600000) return 5 * 3600000;
      if (remMs <= 8 * 86400000) return 7 * 86400000;
      if (remMs <= 32 * 86400000) return 30 * 86400000;
    }
    return 0;
  }

  function computeBurnForecast(poolOrWin, nowInput) {
    if (!poolOrWin) return null;
    const zh = getLang() === "zh";
    const now = Number.isFinite(nowInput) ? nowInput : Date.now();
    const firstWin = Array.isArray(poolOrWin.columns)
      ? (poolOrWin.columns.find((c) => c && c.window)?.window || null)
      : poolOrWin;
    const rawRem = Number.isFinite(poolOrWin.remainingPercent)
      ? poolOrWin.remainingPercent
      : (firstWin && Number.isFinite(firstWin.usedPercent) ? Math.round(100 - firstWin.usedPercent) : null);
    if (rawRem === null || !Number.isFinite(rawRem)) return null;
    const remaining = Math.max(0, Math.min(100, rawRem));
    const used = 100 - remaining;

    if (firstWin && firstWin.id === "custom_api") return null;
    if (remaining >= 99) {
      return {
        tone: "ok",
        text: zh ? "满血可用" : "Full capacity",
        title: zh ? "当前窗口额度几乎未消耗" : "Window quota is at full capacity"
      };
    }
    if (remaining <= 0) {
      return {
        tone: "danger",
        text: zh ? "已触顶 · 等待重置" : "Depleted · awaiting reset",
        title: zh ? "当前窗口额度已耗尽" : "Window quota is depleted"
      };
    }

    const resetsAtMs = firstWin?.resetsAt ? Date.parse(firstWin.resetsAt) : NaN;
    const remMs = Number.isFinite(resetsAtMs) ? resetsAtMs - now : NaN;
    const durMs = inferWindowDurationMs({
      windowDurationMs: firstWin?.windowDurationMs,
      windowDurationMins: firstWin?.windowDurationMins,
      kind: poolOrWin.kind || firstWin?.kind,
      label: poolOrWin.label || firstWin?.label
    }, remMs);

    if (!Number.isFinite(remMs) || remMs <= 0 || !durMs || durMs <= remMs) {
      const tone = remaining >= 50 ? "ok" : remaining >= 20 ? "warn" : "danger";
      return {
        tone,
        text: zh ? (remaining >= 50 ? "节奏平稳 · 余量充足" : remaining >= 20 ? "注意消耗节奏" : "余量偏低") : (remaining >= 50 ? "Healthy headroom" : remaining >= 20 ? "Watch pace" : "Low quota"),
        title: ""
      };
    }

    const elapsedMs = durMs - remMs;
    if (elapsedMs < 120000) {
      return {
        tone: "ok",
        text: zh ? "新窗口刚重置" : "Fresh window",
        title: zh ? "窗口刚刚开始，暂无足够消耗样本" : "Window just reset"
      };
    }

    const ratePerMs = used / elapsedMs;
    const ttfMs = ratePerMs > 0 ? remaining / ratePerMs : Infinity;
    if (ttfMs < remMs * 0.92) {
      const durStr = fmtDurLong(ttfMs);
      const tone = ttfMs < remMs * 0.5 || remaining <= 20 ? "danger" : "warn";
      return {
        tone,
        text: zh ? "消耗偏快 · 约 " + durStr + " 后触顶" : "Fast · ~" + durStr + " to cap",
        title: zh
          ? "按当前消耗速率，预计将在重置前约 " + durStr + " 耗尽额度"
          : "At current burn rate, quota will hit 0% in ~" + durStr + " before reset"
      };
    }

    const projectedLeft = Math.max(0, Math.min(100, Math.round(remaining - ratePerMs * remMs)));
    return {
      tone: "ok",
      text: zh ? "节奏平稳 · 重置前够用 (余~" + projectedLeft + "%)" : "Steady · ~" + projectedLeft + "% at reset",
      title: zh
        ? "按当前速率，窗口重置时预计仍剩约 " + projectedLeft + "%"
        : "At current burn rate, ~" + projectedLeft + "% will remain at reset"
    };
  }

  function toneForRemaining(rem) {
    return rem >= 50 ? "ok" : rem >= 20 ? "warn" : "danger";
  }

  function normalizeWindowForNow(w, now) {
    if (!w || !w.resetsAt) return w;
    const resetMs = Date.parse(w.resetsAt);
    // Epoch 0 (1970-01-01T00:00:00Z from agy unused buckets) means no active timer; past >0 timestamps have already reset.
    if (Number.isFinite(resetMs) && resetMs > 0 && resetMs <= now) {
      return { ...w, usedPercent: 0, resetsAt: undefined };
    }
    return w;
  }

  function extractWindows(entry, nowInput) {
    const ul = entry?.usageLimits || entry?.snapshot?.usageLimits;
    if (!ul || ul.unavailable || !Array.isArray(ul.windows)) return [];
    const now = Number.isFinite(nowInput) ? nowInput : Date.now();
    return ul.windows
      .filter((w) => w && w.id !== "custom_api" && Number.isFinite(w.usedPercent))
      .map((w) => normalizeWindowForNow(w, now));
  }

  function pickWindowForModel(windows, modelSlug) {
    if (!windows || windows.length === 0) return null;
    let pool = windows;
    if (modelSlug) {
      const slugLower = String(modelSlug).toLowerCase();
      const matched = windows.filter((w) => Array.isArray(w.modelIds) && w.modelIds.some((m) => String(m).toLowerCase() === slugLower || slugLower.includes(String(m).toLowerCase())));
      if (matched.length > 0) {
        pool = matched;
      } else if (/gemini|orchestrator|neon|carbon|hydrogen|argon/i.test(slugLower)) {
        const agGem = windows.filter((w) => /^gemini/i.test(String(w.id || "")) || /\bgemini\b/i.test(String(w.label || "")));
        if (agGem.length > 0) pool = agGem;
      } else if (/claude|sonnet|opus|haiku|gpt/i.test(slugLower)) {
        const ag3p = windows.filter((w) => /^3p[-_]?/i.test(String(w.id || "")) || /claude|gpt/i.test(String(w.label || "")));
        if (ag3p.length > 0) pool = ag3p;
      }
    }
    return pool.reduce((best, cur) => (!best || cur.usedPercent > best.usedPercent ? cur : best), null);
  }

  function getProviderQuota(entry, modelSlug, nowInput) {
    const now = Number.isFinite(nowInput) ? nowInput : Date.now();
    const wins = extractWindows(entry, now);
    if (wins.length === 0) return null;
    const target = pickWindowForModel(wins, modelSlug);
    if (!target) return null;
    const remaining = Math.max(0, Math.min(100, Math.round(100 - target.usedPercent)));
    const remMs = target.resetsAt ? Date.parse(target.resetsAt) - now : NaN;
    const resetShort = Number.isFinite(remMs) && remMs > 0 ? fmtDurShort(remMs) : "";
    const zh = getLang() === "zh";
    const lines = wins.map((w) => {
      const r = Math.max(0, Math.min(100, Math.round(100 - w.usedPercent)));
      const wRemMs = w.resetsAt ? Date.parse(w.resetsAt) - now : NaN;
      const wReset = Number.isFinite(wRemMs) && wRemMs > 0 ? " · ↻ " + fmtDurLong(wRemMs) : "";
      const fc = computeBurnForecast(w, now);
      const fcTxt = fc ? " (" + fc.text + ")" : "";
      return translateWindowLabel(w.label || w.kind || w.id) + ": " + r + "%" + (zh ? " 剩余" : " left") + wReset + fcTxt;
    });
    const acctEmail = String(entry?.auth?.email || entry?.email || "").trim();
    const headerTitle =
      (entry.displayName || entry.driverKind || entry.provider || "") +
      (acctEmail ? " · " + acctEmail : "");
    return {
      remaining,
      tone: toneForRemaining(remaining),
      resetShort,
      tooltip: headerTitle + "\n" + lines.join("\n")
    };
  }

  function buildTopbarPills(providers, nowInput) {
    if (!Array.isArray(providers) || providers.length === 0) return [];
    const now = Number.isFinite(nowInput) ? nowInput : Date.now();
    const active = providers
      .filter((p) => p && extractWindows(p, now).length > 0)
      .slice();
    if (active.length === 0) return [];
    const driverTotals = {};
    const driverSeen = {};
    for (const p of active) {
      const dk = String(p.driverKind || p.driver || p.provider || "other");
      driverTotals[dk] = (driverTotals[dk] || 0) + 1;
    }
    const pills = [];
    for (const p of active) {
      const dk = String(p.driverKind || p.driver || p.provider || "other");
      driverSeen[dk] = (driverSeen[dk] || 0) + 1;
      const idx = driverSeen[dk];
      const total = driverTotals[dk];
      const isAg = /antigravity/i.test(dk);
      const rawDisplay = p.displayName ? String(p.displayName).trim() : "";
      let shortLabel = rawDisplay;
      if (!shortLabel) {
        let base = dk;
        if (isAg) base = "Antigravity";
        else if (/claude/i.test(dk)) base = "Claude";
        else if (/codex|openai/i.test(dk)) base = "Codex";
        else if (/cursor/i.test(dk)) base = "Cursor";
        else if (/grok|xai/i.test(dk)) base = "Grok";
        else if (/gemini/i.test(dk)) base = "Gemini";
        else base = String(dk).split(/\s+/)[0].slice(0, 12);
        shortLabel = total > 1 ? base + "_" + idx : base;
      }
      const q = getProviderQuota(p, null, now);
      if (!q) continue;

      const wins = extractWindows(p, now);
      const geminiWins = isAg
        ? wins.filter((w) => /^gemini/i.test(String(w.id || "")) || /^gemini/i.test(String(w.label || "")))
        : [];
      const poolWins = geminiWins.length > 0 ? geminiWins : wins;
      const sessionWin =
        poolWins.find((w) => w.kind === "session" || /5[- ]?hour|\b5h\b|session/i.test(String(w.label || ""))) ||
        null;
      const weeklyWin =
        poolWins.find((w) => w.kind === "weekly" || /weekly|7[- ]?day|\b7d\b/i.test(String(w.label || ""))) ||
        null;

      if (sessionWin && weeklyWin) {
        const rem5h = Math.max(0, Math.min(100, Math.round(100 - sessionWin.usedPercent)));
        const remWk = Math.max(0, Math.min(100, Math.round(100 - weeklyWin.usedPercent)));
        const minRem = Math.min(rem5h, remWk);
        const ms5h = sessionWin.resetsAt ? Date.parse(sessionWin.resetsAt) - now : NaN;
        const msWk = weeklyWin.resetsAt ? Date.parse(weeklyWin.resetsAt) - now : NaN;
        const rst5h = Number.isFinite(ms5h) && ms5h > 0 ? fmtDurShort(ms5h) : "";
        const rstWk = Number.isFinite(msWk) && msWk > 0 ? fmtDurShort(msWk) : "";
        const resetDual = rst5h || rstWk ? (rst5h || "-") + "/" + (rstWk || "-") : "";
        pills.push({
          id: p.instanceId || p.id || dk + ":" + idx,
          shortLabel,
          dual: true,
          rem5h,
          remWk,
          tone5h: toneForRemaining(rem5h),
          toneWk: toneForRemaining(remWk),
          remaining: minRem,
          tone: toneForRemaining(minRem),
          resetShort: resetDual,
          tooltip: q.tooltip
        });
      } else {
        pills.push({
          id: p.instanceId || p.id || dk + ":" + idx,
          shortLabel,
          dual: false,
          remaining: q.remaining,
          tone: q.tone,
          resetShort: q.resetShort,
          tooltip: q.tooltip
        });
      }
    }
    return pills;
  }

  const api = {
    getLang,
    isZh: () => getLang() === "zh",
    setLang: (next) => {
      const v = next === "en" ? "en" : "zh";
      try { window.localStorage.setItem(LANG_KEY, v); } catch {}
      emitChange();
    },
    toggleLang: () => api.setLang(getLang() === "zh" ? "en" : "zh"),
    getCurrency,
    isCny: () => getCurrency() === "CNY",
    getRate,
    setCurrency: (next) => {
      const v = next === "CNY" ? "CNY" : "USD";
      try { window.localStorage.setItem(CURR_KEY, v); } catch {}
      emitChange();
    },
    toggleCurrency: () => api.setCurrency(getCurrency() === "CNY" ? "USD" : "CNY"),
    translateWindowLabel,
    fmtDurShort,
    fmtDurLong,
    computeBurnForecast,
    getProviderQuota,
    buildTopbarPills,
    subscribe: (listener) => {
      const onUpdate = () => listener({ lang: getLang(), currency: getCurrency(), rate: getRate() });
      window.addEventListener("t3-quota-ui:change", onUpdate);
      window.addEventListener("storage", onUpdate);
      return () => {
        window.removeEventListener("t3-quota-ui:change", onUpdate);
        window.removeEventListener("storage", onUpdate);
      };
    }
  };

  window.__t3QuotaUi = api;
  syncDataset();
})();
