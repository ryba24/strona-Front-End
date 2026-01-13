// Aura Salon – mobile nav + active link + theme + text controls (persisted)

(function () {
  const storageKey = "auraPrefs";

  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  const defaultPrefs = () => {
    const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    return {
      theme: prefersLight ? "light" : "dark",
      fontScale: 1,          // 0.9 - 1.2
      fontFamily: "sans",    // sans | serif | mono
    };
  };

  const loadPrefs = () => {
    try{
      const raw = localStorage.getItem(storageKey);
      if(!raw) return defaultPrefs();
      const parsed = JSON.parse(raw);
      return {
        ...defaultPrefs(),
        ...parsed,
      };
    } catch {
      return defaultPrefs();
    }
  };

  const savePrefs = (prefs) => {
    try{
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {}
  };

  const applyPrefs = (prefs) => {
    // theme
    document.documentElement.setAttribute("data-theme", prefs.theme);

    // font scale
    document.documentElement.style.setProperty("--font-scale", String(prefs.fontScale));

    // font family token
    let family = "var(--font-sans)";
    if (prefs.fontFamily === "serif") family = "var(--font-serif)";
    if (prefs.fontFamily === "mono") family = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";
    document.documentElement.style.setProperty("--font-display", family);

    // update UI (if exists)
    const themeBtn = document.querySelector("[data-theme-toggle]");
    if (themeBtn) {
      const isLight = prefs.theme === "light";
      themeBtn.setAttribute("aria-pressed", isLight ? "true" : "false");
      themeBtn.textContent = isLight ? "Tryb: Jasny" : "Tryb: Ciemny";
    }

    const fontSelect = document.querySelector("[data-font-select]");
    if (fontSelect) fontSelect.value = prefs.fontFamily;

    const sizeLabel = document.querySelector("[data-font-size-label]");
    if (sizeLabel) sizeLabel.textContent = `${Math.round(prefs.fontScale * 100)}%`;
  };

  // ---- Hair length calculator ----
  const calcForm = document.querySelector("[data-hair-calc]");
  const calcResult = document.querySelector("[data-hair-calc-result]");
  const calcReset = document.querySelector("[data-hair-calc-reset]");

  const addMonths = (date, months) => {
    const d = new Date(date);
    const whole = Math.floor(months);
    const frac = months - whole;
    d.setMonth(d.getMonth() + whole);
    d.setDate(d.getDate() + Math.round(frac * 30.437)); // average month length
    return d;
  };

  const formatDatePL = (d) => {
    try {
      return new Intl.DateTimeFormat("pl-PL", { year: "numeric", month: "long", day: "2-digit" }).format(d);
    } catch {
      return d.toISOString().slice(0,10);
    }
  };

  if (calcForm && calcResult) {
    // default start date = today if empty
    const startInput = calcForm.querySelector("#startDate");
    if (startInput && !startInput.value) {
      const today = new Date();
      startInput.value = today.toISOString().slice(0, 10);
    }

    calcForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const currentLen = Number(calcForm.currentLen.value);
      const targetLen = Number(calcForm.targetLen.value);
      const growthRate = Number(calcForm.growthRate.value);
      const trimCm = Number(calcForm.trimCm.value || 0);
      const trimEvery = Number(calcForm.trimEvery.value || 0);
      const startDate = new Date(calcForm.startDate.value || new Date());

      if (![currentLen, targetLen, growthRate].every(n => Number.isFinite(n))) {
        calcResult.innerHTML = "Upewnij się, że wszystkie pola są poprawnie wypełnione.";
        return;
      }

      if (growthRate <= 0) {
        calcResult.innerHTML = "Tempo wzrostu musi być większe od 0.";
        return;
      }

      const needGrowth = targetLen - currentLen;

      if (needGrowth <= 0) {
        calcResult.innerHTML = `Masz już <strong>${currentLen.toFixed(1)} cm</strong>, czyli osiągnąłeś/aś cel (<strong>${targetLen.toFixed(1)} cm</strong>).`;
        return;
      }

      // Approximate trims over time:
      // Over M months, number of trims = floor(M / trimEvery), loss = trims * trimCm
      // net gain = growthRate*M - trimCm*floor(M/trimEvery) >= needGrowth
      // We'll solve by simulation with small step for stability.
      let months = 0;
      let len = currentLen;

      const step = 0.05; // ~1.5 days
      let nextTrimAt = trimEvery > 0 ? trimEvery : Infinity;

      while (months < 240 && len < targetLen) { // cap 20 years
        months += step;
        len += growthRate * step;

        // Apply trim at each trim interval
        if (months + 1e-9 >= nextTrimAt) {
          len -= trimCm;
          nextTrimAt += trimEvery;
        }
      }

      if (months >= 240) {
        calcResult.innerHTML = "Dla tych ustawień cel jest bardzo odległy lub nierealny (sprawdź podcinanie/tempo wzrostu).";
        return;
      }

      const eta = addMonths(startDate, months);
      const trimsCount = (trimEvery > 0 && trimCm > 0) ? Math.floor(months / trimEvery) : 0;
      const lost = trimsCount * trimCm;

      calcResult.innerHTML =
        `Do osiągnięcia <strong>${targetLen.toFixed(1)} cm</strong> brakuje ok. <strong>${needGrowth.toFixed(1)} cm</strong>.<br>` +
        `Szacowany czas: <strong>${months.toFixed(1)} mies.</strong> (≈ ${Math.round(months * 30)} dni).<br>` +
        `Szacowana data: <strong>${formatDatePL(eta)}</strong>.<br>` +
        `Podcięcia w tym czasie: <strong>${trimsCount}</strong> (łącznie −<strong>${lost.toFixed(1)} cm</strong>).`;
    });

    if (calcReset) {
      calcReset.addEventListener("click", () => {
        calcForm.reset();
        const today = new Date();
        const startInput2 = calcForm.querySelector("#startDate");
        if (startInput2) startInput2.value = today.toISOString().slice(0, 10);
        calcResult.textContent = "Wprowadź dane i kliknij Oblicz.";
      });
    }
  }


  // ---- existing: mobile nav ----
  const toggle = document.querySelector("[data-mobile-toggle]");
  const nav = document.querySelector("[data-nav]");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", nav.classList.contains("open") ? "true" : "false");
    });
  }

  // ---- existing: active link ----
  const page = document.body.getAttribute("data-page");
  if (page) {
    document.querySelectorAll(".nav a[data-page]").forEach(a => {
      if (a.getAttribute("data-page") === page) a.classList.add("active");
    });
  }

  // ---- NEW: prefs ----
  let prefs = loadPrefs();
  prefs.fontScale = clamp(Number(prefs.fontScale) || 1, 0.9, 1.2);
  if (!["dark","light"].includes(prefs.theme)) prefs.theme = defaultPrefs().theme;
  if (!["sans","serif","mono"].includes(prefs.fontFamily)) prefs.fontFamily = "sans";

  applyPrefs(prefs);

  // Theme toggle
  const themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      prefs.theme = prefs.theme === "dark" ? "light" : "dark";
      savePrefs(prefs);
      applyPrefs(prefs);
    });
  }

  // Font size
  const incBtn = document.querySelector("[data-font-inc]");
  const decBtn = document.querySelector("[data-font-dec]");
  if (incBtn) {
    incBtn.addEventListener("click", () => {
      prefs.fontScale = clamp((prefs.fontScale + 0.05), 0.9, 1.2);
      savePrefs(prefs);
      applyPrefs(prefs);
    });
  }
  if (decBtn) {
    decBtn.addEventListener("click", () => {
      prefs.fontScale = clamp((prefs.fontScale - 0.05), 0.9, 1.2);
      savePrefs(prefs);
      applyPrefs(prefs);
    });
  }

  // Font family
  const fontSelect = document.querySelector("[data-font-select]");
  if (fontSelect) {
    fontSelect.addEventListener("change", () => {
      const val = fontSelect.value;
      prefs.fontFamily = ["sans","serif","mono"].includes(val) ? val : "sans";
      savePrefs(prefs);
      applyPrefs(prefs);
    });
  }

  // Keep your fake contact form
  const form = document.querySelector("[data-contact-form]");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type='submit']");
      if (btn) {
        const old = btn.textContent;
        btn.textContent = "Wysłano ✓";
        btn.disabled = true;
        setTimeout(() => {
          btn.textContent = old;
          btn.disabled = false;
          form.reset();
        }, 1400);
      }
    });
  }
})();
