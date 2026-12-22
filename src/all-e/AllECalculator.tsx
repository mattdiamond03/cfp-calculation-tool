import { useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { calculateAllE, defaults, euro, explanation, number, rentForCorporation } from "./model";
import type { AllEInput, AllEResult, Corporation } from "./model";
import { createAllEReport } from "./report";
import "../calculator/calculator.css";
import "./all-e.css";

type Snapshot = { input: AllEInput; result: AllEResult };

export default function AllECalculator() {
  const hydrated = useHydrated();
  const [input, setInput] = useState<AllEInput>({ ...defaults });
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [address, setAddress] = useState("");
  const [settingsKey, setSettingsKey] = useState(0);

  function update<K extends keyof AllEInput>(key: K, value: AllEInput[K]) {
    setInput(prev => ({ ...prev, [key]: value }));
    setDirty(snapshot !== null);
    setError("");
  }
  function chooseCorporation(value: Corporation) {
    setInput(prev => ({ ...prev, corporation: value, rentMonthly: rentForCorporation(value, 10) }));
    setDirty(snapshot !== null);
  }
  function calculate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      setSnapshot({ input: { ...input }, result: calculateAllE(input) });
      setDirty(false);
      setError("");
    } catch (err) { setError(err instanceof Error ? err.message : "Controleer uw invoer."); }
  }
  function download() {
    if (!snapshot || dirty) return;
    setReportBusy(true);
    setReportError("");
    try {
      const blob = createAllEReport(snapshot.input, snapshot.result, address.trim());
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Besparingsrapportage_All-E.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch { setReportError("De rapportage kon niet worden gedownload. Probeer het opnieuw."); }
    finally { setReportBusy(false); }
  }
  function reset() {
    setInput({ ...defaults }); setSnapshot(null); setDirty(false); setError("");
    setAddress(""); setReportError(""); setSettingsKey(k => k + 1);
  }
  function numeric(key: keyof AllEInput, label: string, unit: string, min: number, max?: number, step = .01) {
    return <div className="field-group" key={key}>
      <label className="field-name" htmlFor={`alle-${key}`}>{label}</label>
      <div className="const-input-row">
        <input id={`alle-${key}`} aria-label={label} type="number" min={min} max={max} step={step}
          required value={Number.isNaN(input[key]) ? "" : Number(input[key])}
          onChange={e => update(key, e.target.value === "" ? NaN : Number(e.target.value))} />
        <span className="const-unit">{unit}</span>
      </div>
    </div>;
  }
  const r = snapshot?.result;
  const rentMonthly = rentForCorporation(input.corporation, input.rentMonthly);
  return <div className="app-shell all-e">
    <header className="app-header">
      <div className="brand">Comfort Partners<span className="sep">|</span><span className="sub2">TBI</span></div>
      <div className="tagline">Besparingscalculator All-E warmtepomp</div>
    </header>
    <main>
      <div className="alle-intro"><span className="status-pill">Volledig elektrisch</span>
        <p>Ruimteverwarming én tapwater met de warmtepomp. Bekijk wat de overstap voor uw jaarlijkse kosten betekent.</p>
      </div>
      <form onSubmit={calculate}>
        <section className="input-section">
          <p className="eyebrow">Stap 1</p><h1 className="input-label">Uw jaarlijks gasverbruik</h1>
          <p className="input-help">Vul het gasverbruik van uw laatste jaarafrekening in.</p>
          <div className="gas-input-row"><input type="number" aria-label="Jaarlijks gasverbruik in kubieke meter" min="0" step="any" required
            value={Number.isNaN(input.gas) ? "" : input.gas} onChange={e => update("gas", e.target.value === "" ? NaN : Number(e.target.value))} /><span className="unit">m³ / jaar</span></div>
          <input type="range" aria-label="Gasverbruik instellen" min="0" max="3000" step="10" value={Number.isFinite(input.gas) ? Math.min(input.gas, 3000) : 0} onChange={e => update("gas", Number(e.target.value))} />
          <div className="range-scale"><span>0</span><span>1.500</span><span>3.000</span></div>
        </section>
        <section className="huishouden-section">
          <p className="eyebrow">Stap 2</p><h2 className="input-label">Uw huishouden</h2>
          <div className="field-group"><label className="field-name" htmlFor="alle-residents">Aantal bewoners</label>
            <div className="select-wrap"><select id="alle-residents" value={input.residents} onChange={e => update("residents", Number(e.target.value))}>
              {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n === 1 ? "1 bewoner" : `${n} bewoners${n === 6 ? " (of meer)" : ""}`}</option>)}
            </select></div>
          </div>
          <label className="alle-check"><input type="checkbox" checked={input.cookingOnGas} onChange={e => update("cookingOnGas", e.target.checked)} />Ik kook nu op gas</label>
          {input.cookingOnGas && <div className="alle-cooking">
            <p className="field-help">Bij All-E stapt u over op elektrisch koken. Extra elektriciteit voor koken wordt meegerekend; pas de schatting aan bij Instellingen.</p>
          </div>}
          <p className="input-help">Tapwater wordt altijd elektrisch verwarmd.</p>
        </section>
        <section className="huishouden-section">
          <p className="eyebrow">Stap 3</p><h2 className="input-label">Uw woningcorporatie</h2>
          <p className="input-help">Kies uw woningcorporatie voordat u gaat berekenen.</p>
          <div className="field-group select-wrap"><select aria-label="Woningcorporatie" disabled={!hydrated} required value={input.corporation} onChange={e => chooseCorporation(e.target.value as Corporation)}>
            <option value="" disabled>Kies uw woningcorporatie</option><option value="ymere">Ymere</option><option value="alliantie">De Alliantie</option><option value="overig">Overig</option>
          </select></div>
          {input.corporation === "overig" && <div className="field-group">
            <div className="switch-row"><span className="field-name">Huurverhoging</span><label className="switch">
              <input type="checkbox" aria-label="Huurverhoging van toepassing" checked={input.rentMonthly > 0} onChange={e => update("rentMonthly", e.target.checked ? 10 : 0)} />
              <span className="switch-track"><span className="switch-thumb" /></span>
            </label></div>
            <p className="field-value">{euro(rentMonthly)} / maand</p>
            <input type="range" aria-label="Huurverhoging in euro per maand" min="0" max="35" step="1" value={input.rentMonthly} onChange={e => update("rentMonthly", Number(e.target.value))} />
            <div className="range-scale"><span>€ 0</span><span>€ 17,50</span><span>€ 35</span></div>
          </div>}
          {input.corporation && <p className="input-help">Huurverhoging: <strong>{euro(rentMonthly)} / maand</strong> = {euro(rentMonthly * 12)} / jaar.</p>}
        </section>
        <details className="alle-settings" key={settingsKey}>
          <summary>Instellingen <span>SCOP & prijzen</span></summary>
          <div className="alle-settings-inner">
            <p className="model-check-detail">SCOP verwarming: standaard 3,9. SCOP tapwater: standaard 2,2. Pas de waarden aan voor uw installatie.</p>
            {numeric("scopHeating", "SCOP ruimteverwarming", "–", .1, 10, .1)}
            {numeric("scopHotWater", "SCOP tapwater", "–", .1, 10, .1)}
            <h3 className="field-name">Prijzen & constanten</h3>
            {numeric("gasPrice", "Gasprijs", "€ / m³", 0, undefined, .001)}
            {numeric("electricityPrice", "Elektraprijs", "€ / kWh", 0, undefined, .001)}
            {numeric("gasKwh", "Omrekenfactor gas naar kWh", "kWh / m³", .01)}
            {numeric("boilerEfficiency", "Rendement huidige CV", "0–1", .01, 1)}
            {numeric("hotWaterGasPerResident", "Huidig gasverbruik tapwater per bewoner", "m³ / jaar", 0, undefined, 1)}
            {input.cookingOnGas && <>
              {numeric("cookingGas", "Huidig gasverbruik koken", "m³ / jaar", 0, undefined, 1)}
              {numeric("cookingElectricity", "Extra elektriciteit voor koken", "kWh / jaar", 0, undefined, 1)}<p className="alle-assumption">Standaard 1 op 1 omgerekend uit gas: 37 m³ × 9,77 kWh/m³ = ca. 361 kWh per jaar. Pas aan bij afwijkende gegevens.</p>
            </>}
            {numeric("gasFixedCosts", "Vaste gaskosten", "€ / jaar", 0)}
            <label className="alle-check"><input type="checkbox" checked={input.removeGasConnection} onChange={e => update("removeGasConnection", e.target.checked)} />Gasaansluiting wordt beëindigd</label>
            <p className="field-help">Alleen dan vervallen de ingevoerde vaste gaskosten, mits er geen gasverbruik overblijft. Standaard € 350 per jaar; vul uw echte jaarbedrag in.</p>
            <button type="button" className="reset-all-btn" onClick={() => { setInput(prev => ({ ...defaults, gas: prev.gas, residents: prev.residents, cookingOnGas: prev.cookingOnGas, corporation: prev.corporation, rentMonthly: prev.rentMonthly })); setDirty(snapshot !== null); }}>Herstel prijzen en constanten</button>
          </div>
        </details>
        <div className="action-row"><button className="btn-primary" disabled={!input.corporation} type="submit">{snapshot ? "Herbereken" : "Berekenen"}</button><button type="button" className="btn-secondary" onClick={reset}>Reset</button></div>
        {error && <p role="alert" className="alle-error">{error}</p>}
      </form>
      {dirty && <p className="stale-note" role="status">Uw invoer is gewijzigd. Herbereken voordat u de rapportage downloadt.</p>}
      <section aria-label="All-E resultaat" aria-live="polite">
        <p className="eyebrow">Resultaat</p>
        {!r || !snapshot ? <div className="result-placeholder">Kies uw woningcorporatie en klik op <strong>Berekenen</strong> om uw geschatte besparing te zien.</div> : <>
          <div className="meter-card"><p className="meter-label">Geschatte besparing per jaar</p>
            {r.rentAnnual > 0 && <p className="meter-sublabel">na huurverhoging</p>}
            <div className="meter-digits" data-testid="alle-savings">{euro(r.netSavings)}</div>
            <div className="meter-note">{r.netSavings > 0 ? "Dit is een geschatte besparing op basis van uw invoer." : "Let op: op basis van deze invoer is er per saldo geen besparing."}</div>
          </div>
          {r.lowGas && <p className="alle-assumption">Uw gasverbruik is lager dan de geschatte behoefte voor tapwater en koken. Deze delen zijn begrensd op uw totale verbruik.</p>}
          <div className="compare">
            <div className="compare-row old"><span>Huidige energierekening (schatting)</span><span className="amt">{euro(r.oldBill)}</span></div>
            <div className="bar-track"><div className="bar-fill old" style={{ width: `${100 * r.oldBill / Math.max(r.oldBill, r.newBill, 1)}%` }} /></div>
            <div className="compare-row new"><span>Nieuwe energierekening</span><span className="amt">{euro(r.newBill)}</span></div>
            <div className="bar-track"><div className="bar-fill new" style={{ width: `${100 * r.newBill / Math.max(r.oldBill, r.newBill, 1)}%` }} /></div>
            <div className="reduction-line"><span>Gasverbruik per jaar</span><strong data-testid="alle-gas">{number(snapshot.input.gas)} → {number(r.newGas)} m³</strong></div>
          </div>
          <p className="input-help">Alleen kosten die door de overstap veranderen zijn opgenomen. Overig elektriciteitsverbruik, aanschaf, subsidies en onderhoud zijn niet meegerekend.</p>
          <details className="alle-settings"><summary>Berekening <span>Bekijk de opbouw</span></summary><div className="alle-settings-inner">
            <dl className="alle-breakdown">
              <dt>Elektriciteit ruimteverwarming</dt><dd>{number(r.heatingElectricity)} kWh / jaar</dd>
              <dt>Elektriciteit tapwater</dt><dd>{number(r.hotWaterElectricity)} kWh / jaar</dd>
              {r.cookingElectricity > 0 && <><dt>Extra elektriciteit koken</dt><dd>{number(r.cookingElectricity)} kWh / jaar</dd></>}
              <dt>Extra elektriciteit totaal</dt><dd>{number(r.extraElectricity)} kWh / jaar</dd>
              <dt>Besparing vaste gaskosten</dt><dd>{euro(r.fixedCostSavings)} / jaar</dd>
              <dt>Besparing vóór huurverhoging</dt><dd>{euro(r.savings)} / jaar</dd>
              {r.rentAnnual > 0 && <><dt>Huurverhoging per jaar</dt><dd>{euro(r.rentAnnual)}</dd></>}
            </dl>
            {explanation(snapshot.input).map(b => <div className="alle-formula" key={b.title}><h3>{b.title}</h3><p>{b.formula}</p><small>{b.description}</small></div>)}
          </div></details>
          <div className="alle-report"><label className="field-name" htmlFor="alle-address">Adres op rapportage (optioneel)</label><input id="alle-address" type="text" maxLength={160} value={address} onChange={e => setAddress(e.target.value)} placeholder="Straatnaam 1, Plaats" />
            <button type="button" className="btn-report" disabled={dirty || reportBusy} onClick={download}>{reportBusy ? "Rapportage maken…" : "Download All-E rapportage"}</button>
            <p className="field-help">Twee pagina’s: uw resultaat en de uitleg van de formules.</p>
            {reportError && <p role="alert" className="alle-error">{reportError}</p>}
          </div>
        </>}
      </section>
    </main>
    <footer>Dit is een indicatieve berekening op basis van uw invoer en modelaannames. Aan de uitkomst kunnen geen rechten worden ontleend. — Comfort Partners | TBI</footer>
  </div>;
}