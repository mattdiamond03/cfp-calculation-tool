import { buildReportPdf } from "./report.js";

export default function initCalculator() {
  (function () {
    "use strict";

    var GASVERBRUIK_DEFAULT = 1000;
    var HUISHOUDEN_DEFAULT = { aantalBewoners: 2, kokenOpGas: false };

    var STANDAARD = {
      gasprijs: 1.86,
      elektraprijs: 0.35,
      omrekenfactor: 9.77,
      rendementCV: 0.95,
      m3PerBewoner: 50,
      m3KokenOpGas: 37,
      dekkingsgraad: 0.7,
      cop: 4.2,
      huurverhogingAan: true,
      huurverhogingBedrag: 10,
    };

    var state = {
      gasverbruik: GASVERBRUIK_DEFAULT,
      aantalBewoners: HUISHOUDEN_DEFAULT.aantalBewoners,
      kokenOpGas: HUISHOUDEN_DEFAULT.kokenOpGas,
      gasprijs: STANDAARD.gasprijs,
      elektraprijs: STANDAARD.elektraprijs,
      omrekenfactor: STANDAARD.omrekenfactor,
      rendementCV: STANDAARD.rendementCV,
      m3PerBewoner: STANDAARD.m3PerBewoner,
      m3KokenOpGas: STANDAARD.m3KokenOpGas,
      dekkingsgraad: STANDAARD.dekkingsgraad,
      cop: STANDAARD.cop,
      huurverhogingAan: STANDAARD.huurverhogingAan,
      huurverhogingBedrag: STANDAARD.huurverhogingBedrag,
    };

    // Only fields with a genuine "model assumption" standard are checked for
    // deviation. Gasverbruik, aantal bewoners and koken op gas are household
    // facts, not model assumptions, so they're excluded (same logic as before).
    // Huurverhoging IS a modelling choice (whether to include it at all), so
    // it stays in the check, now compared as a boolean.
    var CHECK_FIELDS = [
      { key: "gasprijs", label: "Gasprijs" },
      { key: "elektraprijs", label: "Elektraprijs" },
      { key: "omrekenfactor", label: "Omrekenfactor m³ → kWh" },
      { key: "rendementCV", label: "Rendement CV" },
      { key: "m3PerBewoner", label: "Gasverbruik voor Tapwater per bewoner per jaar (M³)" },
      { key: "m3KokenOpGas", label: "Gasverbruik voor koken op gas per jaar (M³)" },
      { key: "dekkingsgraad", label: "Dekkingsgraad warmtepomp" },
      { key: "cop", label: "COP warmtepomp" },
      { key: "huurverhogingBedrag", label: "Huurverhoging" },
    ];

    function isDeviating(key) {
      var std = STANDAARD[key];
      var cur = state[key];
      if (typeof std === "boolean") return cur !== std;
      return Math.abs(cur - std) > 1e-9;
    }

    var corporatie = "";
    function setHuur(bedrag) {
      state.huurverhogingBedrag = bedrag;
      state.huurverhogingAan = bedrag > 0;
      syncHuurUI();
    }
    function syncHuurUI() {
      q("huurverhogingRange").value = state.huurverhogingBedrag;
      q("huurverhogingToggle").checked = state.huurverhogingAan;
      q("corpHuurRange").value = state.huurverhogingBedrag;
      q("corpHuurToggle").checked = state.huurverhogingAan;
      q("corpHuurValue").textContent = "€ " + state.huurverhogingBedrag + " / maand";
      var note = q("corpNote");
      if (corporatie === "ymere") { note.hidden = false; note.innerHTML = "Bij Ymere geldt <strong>geen huurverhoging</strong>."; }
      else if (corporatie === "alliantie") { note.hidden = false; note.innerHTML = "Bij De Alliantie geldt een huurverhoging van <strong>€ " + state.huurverhogingBedrag + " / maand</strong>."; }
      else note.hidden = true;
    }

    var lastCalc = null;
    var currentPdfUrl = null;
    var hasCalculated = false;
    var resultIsStale = false;

    function berekenBasisverbruik() {
      return state.aantalBewoners * state.m3PerBewoner + (state.kokenOpGas ? state.m3KokenOpGas : 0);
    }

    function berekenBesparing(p) {
      var basisverbruik = berekenBasisverbruik();
      var gasverbruikRV = p.gasverbruik - basisverbruik;
      var nieuweGasverbruikRV = (1 - p.dekkingsgraad) * gasverbruikRV;
      var nieuweGasverbruikTotaal = nieuweGasverbruikRV + basisverbruik;
      var verminderingGasverbruik = gasverbruikRV - nieuweGasverbruikRV;

      var extraElektraverbruik = (p.dekkingsgraad * gasverbruikRV * p.rendementCV * p.omrekenfactor) / p.cop;

      var extraElektrakosten = extraElektraverbruik * p.elektraprijs;
      var nieuweGaskostenRV = nieuweGasverbruikRV * p.gasprijs;
      var kostenBasisverbruik = basisverbruik * p.gasprijs;

      var huurverhogingBedrag = p.huurverhogingAan ? p.huurverhogingBedrag * 12 : 0;

      var oudeEnergierekening = p.gasverbruik * p.gasprijs;
      var nieuweEnergierekening = extraElektrakosten + nieuweGaskostenRV + kostenBasisverbruik;
      var totaleBesparing = oudeEnergierekening - nieuweEnergierekening;
      var besparingNaHuur = totaleBesparing - huurverhogingBedrag;

      return {
        gasverbruikTotaal: p.gasverbruik,
        nieuweGasverbruikTotaal: nieuweGasverbruikTotaal,
        verminderingGasverbruik: verminderingGasverbruik,
        oudeEnergierekening: oudeEnergierekening,
        nieuweEnergierekening: nieuweEnergierekening,
        totaleBesparing: totaleBesparing,
        besparingNaHuur: besparingNaHuur,
      };
    }

    // ---------- formatting ----------
    var fmtEUR0 = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
    var fmtNum0 = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 0 });
    function fmtM3(v) {
      return fmtNum0.format(Math.round(v)) + " m³";
    }

    // ---------- count-up animation ----------
    var lastMeterValue = null;
    function animateMeter(el, from, to, formatter, duration) {
      if (from === null || !isFinite(from)) {
        el.textContent = formatter(to);
        lastMeterValue = to;
        return;
      }
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var progress = Math.min((ts - start) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        var current = from + (to - from) * eased;
        el.textContent = formatter(current);
        if (progress < 1) requestAnimationFrame(step);
        else {
          el.textContent = formatter(to);
          lastMeterValue = to;
        }
      }
      requestAnimationFrame(step);
    }

    var prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var els = {};
    function q(id) {
      return document.getElementById(id);
    }

    // ---------- settings / model-check rendering (always live) ----------
    function renderSettings() {
      q("derivedBasisverbruik").textContent = fmtM3(berekenBasisverbruik());

      q("dekkingsgraadValue").textContent = Math.round(state.dekkingsgraad * 100) + "%";
      q("copValue").textContent = state.cop.toFixed(1).replace(".", ",");
      q("m3PerBewonerValue").textContent = fmtM3(state.m3PerBewoner);
      q("m3KokenValue").textContent = fmtM3(state.m3KokenOpGas);
      q("huurverhogingValue").textContent = "€ " + state.huurverhogingBedrag + " / maand";

      toggleReset("dekkingsgraadReset", "dekkingsgraad");
      toggleReset("copReset", "cop");
      toggleReset("gasprijsReset", "gasprijs");
      toggleReset("elektraprijsReset", "elektraprijs");
      toggleReset("omrekenfactorReset", "omrekenfactor");
      toggleReset("rendementCVReset", "rendementCV");
      toggleReset("m3PerBewonerReset", "m3PerBewoner");
      toggleReset("m3KokenReset", "m3KokenOpGas");
      toggleReset("huurverhogingReset", "huurverhogingBedrag");

      var afwijkingen = CHECK_FIELDS.filter(function (f) {
        return isDeviating(f.key);
      });

      var pill = q("statusPill");
      var pillText = q("statusPillText");
      var detail = q("modelCheckDetail");

      if (afwijkingen.length === 0) {
        pill.classList.remove("warn");
        pillText.textContent = "Standaard";
        detail.innerHTML = "Alle model-instellingen staan op de standaardwaarde.";
      } else {
        pill.classList.add("warn");
        pillText.textContent = afwijkingen.length + " afwijking" + (afwijkingen.length > 1 ? "en" : "");
        var namen = afwijkingen
          .map(function (f) {
            return f.label;
          })
          .join(", ");
        detail.innerHTML = "<strong>Afwijkende waarde" + (afwijkingen.length > 1 ? "n" : "") + ":</strong> " + namen;
      }
    }

    function toggleReset(id, key) {
      var btn = q(id);
      if (!btn) return;
      btn.hidden = !isDeviating(key);
    }

    // ---------- result rendering (only on Berekenen / Herbereken) ----------
    function renderResult() {
      var r = berekenBesparing(state);

      var meterEl = q("meterValue");
      if (prefersReducedMotion) {
        meterEl.textContent = fmtEUR0.format(r.besparingNaHuur);
        lastMeterValue = r.besparingNaHuur;
      } else {
        animateMeter(
          meterEl,
          lastMeterValue,
          r.besparingNaHuur,
          function (v) {
            return fmtEUR0.format(v);
          },
          500,
        );
      }

      q("meterSublabel").hidden = !state.huurverhogingAan;

      var noteEl = q("meterNote");
      var noteText = q("meterNoteText");
      if (state.huurverhogingAan) {
        if (r.besparingNaHuur > 0) {
          noteEl.classList.remove("negative");
          noteText.textContent = "Ook na de huurverhoging houdt u besparing over.";
        } else {
          noteEl.classList.add("negative");
          noteText.textContent = "Let op: na de huurverhoging is er per saldo geen besparing.";
        }
      } else {
        if (r.besparingNaHuur > 0) {
          noteEl.classList.remove("negative");
          noteText.textContent = "Dit is een geschatte besparing op basis van uw invoer.";
        } else {
          noteEl.classList.add("negative");
          noteText.textContent = "Let op: op basis van deze invoer is er geen besparing.";
        }
      }

      q("oudBedrag").textContent = fmtEUR0.format(r.oudeEnergierekening);
      q("nieuwBedrag").textContent = fmtEUR0.format(r.nieuweEnergierekening);
      var maxBedrag = Math.max(r.oudeEnergierekening, r.nieuweEnergierekening, 1);
      q("oudBar").style.width = (100 * r.oudeEnergierekening) / maxBedrag + "%";
      q("nieuwBar").style.width = (100 * r.nieuweEnergierekening) / maxBedrag + "%";

      q("gasReductie").textContent = fmtM3(r.gasverbruikTotaal) + " → " + fmtM3(r.nieuweGasverbruikTotaal);
    }

    function markDirty() {
      if (hasCalculated) {
        resultIsStale = true;
        q("staleNote").hidden = false;
      }
      renderSettings();
    }

    // ---------- wiring ----------
    function syncPair(numberEl, rangeEl, onChange, clamp) {
      numberEl.addEventListener("input", function () {
        var v = parseFloat(numberEl.value);
        if (isNaN(v)) return;
        if (clamp) v = clamp(v);
        rangeEl.value = v;
        onChange(v);
        markDirty();
      });
      rangeEl.addEventListener("input", function () {
        var v = parseFloat(rangeEl.value);
        numberEl.value = v;
        onChange(v);
        markDirty();
      });
    }

    var onReady = function (fn) {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
      else fn();
    };

    onReady(function () {
      syncPair(
        q("gasverbruikNumber"),
        q("gasverbruikRange"),
        function (v) {
          state.gasverbruik = v;
        },
        function (v) {
          return Math.max(0, v);
        },
      );

      q("bewonersSelect").addEventListener("change", function () {
        state.aantalBewoners = parseFloat(this.value);
        markDirty();
      });

      q("kokenOpGasToggle").addEventListener("change", function () {
        state.kokenOpGas = this.checked;
        markDirty();
      });

      q("corporatieSelect").addEventListener("change", function () {
        corporatie = this.value;
        q("corpOverig").hidden = corporatie !== "overig";
        if (corporatie === "ymere") setHuur(0);
        else if (corporatie === "alliantie") setHuur(10);
        else syncHuurUI();
        q("calcButton").disabled = !corporatie;
        markDirty();
      });
      q("corpHuurRange").addEventListener("input", function () {
        setHuur(parseFloat(this.value));
        markDirty();
      });
      q("corpHuurToggle").addEventListener("change", function () {
        setHuur(this.checked ? (state.huurverhogingBedrag || STANDAARD.huurverhogingBedrag) : 0);
        markDirty();
      });

      q("huurverhogingRange").addEventListener("input", function () {
        var v = parseFloat(this.value);
        state.huurverhogingBedrag = v;
        state.huurverhogingAan = v > 0;
        q("huurverhogingToggle").checked = state.huurverhogingAan;
        syncHuurUI();
        markDirty();
      });

      q("huurverhogingToggle").addEventListener("change", function () {
        if (this.checked) {
          state.huurverhogingAan = true;
          if (state.huurverhogingBedrag === 0) {
            state.huurverhogingBedrag = STANDAARD.huurverhogingBedrag;
            q("huurverhogingRange").value = state.huurverhogingBedrag;
          }
        } else {
          state.huurverhogingAan = false;
          state.huurverhogingBedrag = 0;
          q("huurverhogingRange").value = 0;
        }
        syncHuurUI();
        markDirty();
      });

      q("dekkingsgraadRange").addEventListener("input", function () {
        state.dekkingsgraad = parseFloat(this.value) / 100;
        markDirty();
      });

      q("copRange").addEventListener("input", function () {
        state.cop = parseFloat(this.value);
        markDirty();
      });

      q("m3PerBewonerRange").addEventListener("input", function () {
        state.m3PerBewoner = parseFloat(this.value);
        markDirty();
      });

      q("m3KokenRange").addEventListener("input", function () {
        state.m3KokenOpGas = parseFloat(this.value);
        markDirty();
      });

      function wireConst(inputId, key, transform) {
        q(inputId).addEventListener("input", function () {
          var raw = parseFloat(this.value);
          if (isNaN(raw)) return;
          state[key] = transform ? transform(raw) : raw;
          markDirty();
        });
      }
      wireConst("gasprijsInput", "gasprijs");
      wireConst("elektraprijsInput", "elektraprijs");
      wireConst("omrekenfactorInput", "omrekenfactor");
      wireConst("rendementCVInput", "rendementCV", function (v) {
        return v / 100;
      });

      // individual resets (model-assumption fields only)
      q("dekkingsgraadReset").addEventListener("click", function () {
        state.dekkingsgraad = STANDAARD.dekkingsgraad;
        q("dekkingsgraadRange").value = state.dekkingsgraad * 100;
        markDirty();
      });
      q("copReset").addEventListener("click", function () {
        state.cop = STANDAARD.cop;
        q("copRange").value = state.cop;
        markDirty();
      });
      q("m3PerBewonerReset").addEventListener("click", function () {
        state.m3PerBewoner = STANDAARD.m3PerBewoner;
        q("m3PerBewonerRange").value = state.m3PerBewoner;
        markDirty();
      });
      q("m3KokenReset").addEventListener("click", function () {
        state.m3KokenOpGas = STANDAARD.m3KokenOpGas;
        q("m3KokenRange").value = state.m3KokenOpGas;
        markDirty();
      });
      q("huurverhogingReset").addEventListener("click", function () {
        state.huurverhogingBedrag = STANDAARD.huurverhogingBedrag;
        state.huurverhogingAan = STANDAARD.huurverhogingAan;
        q("huurverhogingRange").value = state.huurverhogingBedrag;
        syncHuurUI();
        markDirty();
      });
      var constResetMap = {
        gasprijsReset: ["gasprijs", "gasprijsInput", 1],
        elektraprijsReset: ["elektraprijs", "elektraprijsInput", 1],
        omrekenfactorReset: ["omrekenfactor", "omrekenfactorInput", 1],
        rendementCVReset: ["rendementCV", "rendementCVInput", 100],
      };
      Object.keys(constResetMap).forEach(function (btnId) {
        q(btnId).addEventListener("click", function () {
          var conf = constResetMap[btnId];
          var key = conf[0],
            inputId = conf[1],
            mult = conf[2];
          state[key] = STANDAARD[key];
          q(inputId).value = STANDAARD[key] * mult;
          markDirty();
        });
      });

      q("resetAllBtn").addEventListener("click", function () {
        state.gasprijs = STANDAARD.gasprijs;
        state.elektraprijs = STANDAARD.elektraprijs;
        state.omrekenfactor = STANDAARD.omrekenfactor;
        state.rendementCV = STANDAARD.rendementCV;
        state.m3PerBewoner = STANDAARD.m3PerBewoner;
        state.m3KokenOpGas = STANDAARD.m3KokenOpGas;
        state.dekkingsgraad = STANDAARD.dekkingsgraad;
        state.cop = STANDAARD.cop;
        state.huurverhogingAan = STANDAARD.huurverhogingAan;
        state.huurverhogingBedrag = STANDAARD.huurverhogingBedrag;
        q("gasprijsInput").value = STANDAARD.gasprijs;
        q("elektraprijsInput").value = STANDAARD.elektraprijs;
        q("omrekenfactorInput").value = STANDAARD.omrekenfactor;
        q("rendementCVInput").value = STANDAARD.rendementCV * 100;
        q("m3PerBewonerRange").value = STANDAARD.m3PerBewoner;
        q("m3KokenRange").value = STANDAARD.m3KokenOpGas;
        q("dekkingsgraadRange").value = STANDAARD.dekkingsgraad * 100;
        q("copRange").value = STANDAARD.cop;
        q("huurverhogingRange").value = STANDAARD.huurverhogingBedrag;
        syncHuurUI();
        markDirty();
      });

      // ---------- Berekenen / Herbereken ----------
      q("calcButton").addEventListener("click", function () {
        if (!corporatie) return;
        renderResult();
        lastCalc = {
          state: JSON.parse(JSON.stringify(state)),
          result: berekenBesparing(state),
          basisverbruik: berekenBasisverbruik(),
        };
        q("reportButton").disabled = false;
        hasCalculated = true;
        resultIsStale = false;
        q("staleNote").hidden = true;
        q("calcButton").textContent = "Herbereken";
        q("resultPlaceholder").hidden = true;
        q("resultContent").hidden = false;
        if (!prefersReducedMotion && q("resultContent").scrollIntoView) {
          q("resultContent").scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });

      // ---------- Reset (full, back to starting position) ----------
      q("resetButton").addEventListener("click", function () {
        state.gasverbruik = GASVERBRUIK_DEFAULT;
        state.aantalBewoners = HUISHOUDEN_DEFAULT.aantalBewoners;
        state.kokenOpGas = HUISHOUDEN_DEFAULT.kokenOpGas;
        state.gasprijs = STANDAARD.gasprijs;
        state.elektraprijs = STANDAARD.elektraprijs;
        state.omrekenfactor = STANDAARD.omrekenfactor;
        state.rendementCV = STANDAARD.rendementCV;
        state.m3PerBewoner = STANDAARD.m3PerBewoner;
        state.m3KokenOpGas = STANDAARD.m3KokenOpGas;
        state.dekkingsgraad = STANDAARD.dekkingsgraad;
        state.cop = STANDAARD.cop;
        state.huurverhogingAan = STANDAARD.huurverhogingAan;
        state.huurverhogingBedrag = STANDAARD.huurverhogingBedrag;

        q("gasverbruikNumber").value = state.gasverbruik;
        q("gasverbruikRange").value = state.gasverbruik;
        q("bewonersSelect").value = state.aantalBewoners;
        q("kokenOpGasToggle").checked = state.kokenOpGas;
        q("dekkingsgraadRange").value = state.dekkingsgraad * 100;
        q("copRange").value = state.cop;
        q("m3PerBewonerRange").value = state.m3PerBewoner;
        q("m3KokenRange").value = state.m3KokenOpGas;
        q("huurverhogingRange").value = state.huurverhogingBedrag;
        q("huurverhogingToggle").checked = state.huurverhogingAan;
        q("gasprijsInput").value = state.gasprijs;
        q("elektraprijsInput").value = state.elektraprijs;
        q("omrekenfactorInput").value = state.omrekenfactor;
        q("rendementCVInput").value = state.rendementCV * 100;
        corporatie = "";
        q("corporatieSelect").value = "";
        q("corpOverig").hidden = true;
        q("calcButton").disabled = true;
        syncHuurUI();

        hasCalculated = false;
        resultIsStale = false;
        lastMeterValue = null;
        q("staleNote").hidden = true;
        q("calcButton").textContent = "Berekenen";
        q("resultPlaceholder").hidden = false;
        q("resultContent").hidden = true;
        lastCalc = null;
        q("reportButton").disabled = true;

        q("advancedPanel").classList.remove("open");
        q("advancedToggle").setAttribute("aria-expanded", "false");
        q("constantenPanel").classList.remove("open");
        q("constantenToggle").setAttribute("aria-expanded", "false");

        renderSettings();
      });

      // ---------- Rapportage ----------
      var addressModal = q("addressModal");
      var pdfModal = q("pdfModal");

      function closeAddressModal() {
        addressModal.hidden = true;
      }

      q("reportButton").addEventListener("click", function () {
        if (!lastCalc) return;
        q("addressError").hidden = true;
        addressModal.hidden = false;
        q("addressInput").focus();
      });
      q("addressCancel").addEventListener("click", closeAddressModal);
      addressModal.addEventListener("click", function (e) {
        if (e.target === addressModal) closeAddressModal();
      });
      q("addressInput").addEventListener("keydown", function (e) {
        if (e.key === "Enter") q("addressConfirm").click();
      });

      q("addressConfirm").addEventListener("click", function () {
        var address = q("addressInput").value.trim();
        if (!address) {
          q("addressError").hidden = false;
          return;
        }
        if (!lastCalc) return;

        var report = buildReportPdf({
          address: address,
          state: lastCalc.state,
          result: lastCalc.result,
          basisverbruik: lastCalc.basisverbruik,
        });

        if (currentPdfUrl) URL.revokeObjectURL(currentPdfUrl);
        currentPdfUrl = report.url;

        q("pdfModalTitle").textContent = report.title;
        q("pdfFrame").src = report.url;
        var dl = q("pdfDownload");
        dl.href = report.url;
        dl.setAttribute("download", report.filename);
        q("pdfNewTab").href = report.url;

        closeAddressModal();
        pdfModal.hidden = false;
      });

      q("pdfClose").addEventListener("click", function () {
        pdfModal.hidden = true;
        q("pdfFrame").src = "about:blank";
      });

      // accordions
      var advancedToggle = q("advancedToggle");
      var advancedPanel = q("advancedPanel");
      advancedToggle.addEventListener("click", function () {
        var open = advancedPanel.classList.toggle("open");
        advancedToggle.setAttribute("aria-expanded", open ? "true" : "false");
      });

      var constToggle = q("constantenToggle");
      var constPanel = q("constantenPanel");
      constToggle.addEventListener("click", function () {
        var open = constPanel.classList.toggle("open");
        constToggle.setAttribute("aria-expanded", open ? "true" : "false");
      });

      renderSettings();
    });
  })();
}
