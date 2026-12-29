/* Incremental Coffee — Progressive Enhancement Script
 * Zero dependencies. All core content is statically rendered in HTML.
 */

(function () {
  "use strict";

  // ── Theme Toggle (default: Dark Roast) ─────────────────────────────────────
  const THEME_KEY = "ic_theme";
  const root = document.documentElement;
  const toggleBtn = document.querySelector("[data-theme-toggle]");

  function applyTheme(theme) {
    if (theme === "light") {
      root.setAttribute("data-theme", "light");
      if (toggleBtn) {
        toggleBtn.textContent = "[DARK]";
        toggleBtn.setAttribute("aria-label", "Switch to Dark Roast theme");
      }
    } else {
      root.removeAttribute("data-theme");
      if (toggleBtn) {
        toggleBtn.textContent = "[LIGHT]";
        toggleBtn.setAttribute("aria-label", "Switch to Light Paper theme");
      }
    }
  }

  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") {
      applyTheme(saved);
    } else {
      applyTheme("dark");
    }
  } catch (_) {
    applyTheme("dark");
  }

  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (_) {}
    });
  }

  // ── Screenshot Lightbox (<dialog>) ─────────────────────────────────────────
  const lightbox = document.getElementById("screenshot-lightbox");
  if (lightbox && typeof lightbox.showModal === "function") {
    const lbImg = document.getElementById("lightbox-img");
    const lbCaption = document.getElementById("lightbox-caption");
    const lbClose = document.getElementById("lightbox-close");

    document.querySelectorAll("[data-lightbox-src]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        lbImg.src = btn.getAttribute("data-lightbox-src");
        lbImg.alt = btn.getAttribute("data-lightbox-alt") || "";
        lbCaption.textContent = btn.getAttribute("data-lightbox-caption") || "";
        lightbox.showModal();
      });
    });

    if (lbClose) {
      lbClose.addEventListener("click", function () {
        lightbox.close();
      });
    }

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) {
        lightbox.close();
      }
    });
  }

  // ── Roast Quality Luck & Odds Calculator (roasts.html) ─────────────────────
  // Exact formula matching BeanQuality.kt:
  //   stepChance(q, luck) = (q == DARK) ? 1.0 : Math.min(0.45, (1 / baseDenominator) * Math.max(1, luck))
  //   effectiveOddsMap walks rarestFirst, assigning remaining * stepChance(q, luck).
  const tableBody = document.getElementById("roast-odds-body");
  const luckInput = document.getElementById("luck-input");
  const luckSlider = document.getElementById("luck-slider");
  const adBoostCheck = document.getElementById("ad-boost");
  const serendipityInput = document.getElementById("serendipity-level");

  function formatCompact(n) {
    if (!Number.isFinite(n)) return "∞";
    if (n >= 1e12) return (n / 1e12).toFixed(n >= 1e13 ? 1 : 2) + "T";
    if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 1 : 2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 1 : 2) + "K";
    if (n >= 100) return n.toFixed(0);
    if (n >= 10) return n.toFixed(1);
    return n.toFixed(2);
  }

  function formatProbability(p) {
    if (p <= 0) return "< 0.0001%";
    if (p >= 0.01) return (p * 100).toFixed(p >= 0.1 ? 1 : 2) + "%";
    const oneIn = 1 / p;
    return "1 in " + formatCompact(oneIn);
  }

  function updateCalculator() {
    if (!tableBody || !luckInput) return;

    const baseLuck = Math.max(1, Number(luckInput.value) || 1);
    const adMult = adBoostCheck && adBoostCheck.checked ? 1.5 : 1;
    const serLvl = serendipityInput ? Math.max(0, Math.min(35, Math.floor(Number(serendipityInput.value) || 0))) : 0;
    const serMult = Math.pow(2.2, serLvl);
    const totalLuck = baseLuck * adMult * serMult;

    if (luckSlider) {
      const logVal = Math.log10(Math.max(1, baseLuck));
      luckSlider.value = String(Math.max(0, Math.min(14, logVal)));
    }

    const rows = Array.from(tableBody.querySelectorAll("tr[data-denom]"));
    const rarestFirst = rows.slice().reverse();

    let remaining = 1.0;
    let bestRow = null;
    let bestProb = -1;
    let expectedValueMult = 0;
    let otbProb = 0;
    const probs = new Map();

    rarestFirst.forEach(function (row) {
      const id = row.getAttribute("data-roast-id");
      const denom = Number(row.getAttribute("data-denom"));
      const valMult = Number(row.getAttribute("data-value"));
      let prob;
      if (id === "DARK") {
        prob = remaining;
      } else {
        const step = Math.min(0.45, (1 / denom) * totalLuck);
        prob = remaining * step;
        remaining = Math.max(0, remaining - prob);
      }
      probs.set(row, prob);
      expectedValueMult += prob * valMult;
      if (prob > bestProb) {
        bestProb = prob;
        bestRow = row;
      }
      if (id === "ONE_TRUE_BEAN") {
        otbProb = prob;
      }
    });

    rows.forEach(function (row) {
      const prob = probs.get(row) || 0;
      const cell = row.querySelector("[data-odds-cell]");
      if (cell) {
        cell.textContent = formatProbability(prob);
      }
      row.classList.toggle("is-most-likely", row === bestRow);
    });

    const outTotalLuck = document.getElementById("calc-total-luck");
    const outMostLikely = document.getElementById("calc-most-likely");
    const outExpectedValue = document.getElementById("calc-expected-value");
    const outOtb = document.getElementById("calc-otb-odds");

    if (outTotalLuck) outTotalLuck.textContent = "x" + formatCompact(totalLuck);
    if (outMostLikely && bestRow) {
      outMostLikely.textContent =
        bestRow.getAttribute("data-name") + " (" + formatProbability(bestProb) + ")";
    }
    if (outExpectedValue) outExpectedValue.textContent = formatCompact(expectedValueMult) + "x";
    if (outOtb) outOtb.textContent = formatProbability(otbProb);
  }

  if (tableBody && luckInput) {
    luckInput.addEventListener("input", updateCalculator);
    if (luckSlider) {
      luckSlider.addEventListener("input", function () {
        const val = Math.pow(10, Number(luckSlider.value));
        luckInput.value = val >= 1000 ? String(Math.round(val)) : val.toFixed(1);
        updateCalculator();
      });
    }
    if (adBoostCheck) adBoostCheck.addEventListener("change", updateCalculator);
    if (serendipityInput) serendipityInput.addEventListener("input", updateCalculator);

    document.querySelectorAll("[data-luck-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        luckInput.value = btn.getAttribute("data-luck-preset");
        updateCalculator();
      });
    });

    updateCalculator();
  }

  // ── Tier Filter Chips (roasts.html) ────────────────────────────────────────
  const filterChips = document.querySelectorAll("[data-tier-filter]");
  if (filterChips.length && tableBody) {
    filterChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        const filter = chip.getAttribute("data-tier-filter");
        filterChips.forEach(function (c) {
          c.setAttribute("aria-pressed", c === chip ? "true" : "false");
        });
        tableBody.querySelectorAll("tr[data-group]").forEach(function (row) {
          if (filter === "ALL" || row.getAttribute("data-group") === filter) {
            row.hidden = false;
          } else {
            row.hidden = true;
          }
        });
      });
    });
  }
})();
