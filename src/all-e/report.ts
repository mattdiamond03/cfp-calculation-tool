import { jsPDF } from "jspdf";
import { euro, explanation, number, rentForCorporation } from "./model";
import type { AllEInput, AllEResult } from "./model";

export function createAllEReport(s: AllEInput, r: AllEResult, address: string): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 18;
  let y = 42;
  const bodyWidth = 174;
  function header(title: string, page: number) {
    doc.setFillColor(99, 13, 128); doc.rect(0, 0, 210, 30, "F");
    doc.setFont("helvetica", "bold"); doc.setTextColor(255,255,255); doc.setFontSize(9);
    doc.text("COMFORT PARTNERS | TBI", margin, 11);
    doc.setFontSize(15); doc.text(title, margin, 22);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(101,93,109);
    doc.text(`All-E warmtepomp | ${page} / 2`, 192, 287, { align: "right" });
  }
  function line(label: string, value: string) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(34,17,41);
    doc.text(label, margin, y); doc.setFont("helvetica", "bold"); doc.text(value, 192, y, { align: "right" });
    y += 7;
  }
  function heading(text: string) {
    y += 4; doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(99,13,128);
    doc.text(text, margin, y); y += 8;
  }
  header("Besparingsrapportage All-E", 1);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(101,93,109);
  if (address) { const addressLines = doc.splitTextToSize(address, bodyWidth); doc.text(addressLines, margin, y); y += addressLines.length * 4.5 + 3; }
  line("Jaarlijks gasverbruik", `${number(s.gas)} m³`);
  line("Aantal bewoners", String(s.residents));
  line("Woningcorporatie", s.corporation === "alliantie" ? "De Alliantie" : s.corporation === "ymere" ? "Ymere" : "Overig");
  line("SCOP ruimteverwarming / tapwater", `${s.scopHeating.toFixed(1).replace(".", ",")} / ${s.scopHotWater.toFixed(1).replace(".", ",")}`);
  line("Gasprijs / elektraprijs", `€ ${s.gasPrice.toFixed(3).replace(".", ",")} / m³ | € ${s.electricityPrice.toFixed(3).replace(".", ",")} / kWh`);
  line("Omrekenfactor / rendement CV", `${s.gasKwh} kWh/m³ | ${number(s.boilerEfficiency * 100)}%`);
  line("Huidig gas tapwater per bewoner", `${number(s.hotWaterGasPerResident)} m³ / jaar`);
  line("Koken", s.cookingOnGas ? "Van gas naar elektrisch" : "Al elektrisch");
  if (s.cookingOnGas) line("Huidig gas voor koken", `${number(s.cookingGas)} m³ / jaar`);
  line("Gasaansluiting beëindigd", r.connectionRemoved ? "Ja" : "Nee");
  heading("Berekening per jaar");
  line("Elektriciteit ruimteverwarming", `${number(r.heatingElectricity)} kWh`);
  line("Elektriciteit tapwater", `${number(r.hotWaterElectricity)} kWh`);
  if (s.cookingOnGas) line("Extra elektriciteit koken", `${number(r.cookingElectricity)} kWh`);
  line("Extra elektriciteit totaal", `${number(r.extraElectricity)} kWh`);
  line("Gasverbruik na overstap", `${number(r.newGas)} m³`);
  line("Vaste gaskosten huidig / besparing", `${euro(s.gasFixedCosts)} / ${euro(r.fixedCostSavings)}`);
  line("Huidige energierekening (schatting)", euro(r.oldBill));
  line("Nieuwe energierekening", euro(r.newBill));
  line("Besparing vóór huurverhoging", euro(r.savings));
  if (r.rentAnnual > 0) line("Huurverhoging (maand × 12)", `${euro(rentForCorporation(s.corporation, s.rentMonthly))} / maand = ${euro(r.rentAnnual)} / jaar`);
  heading(r.rentAnnual > 0 ? "Geschatte besparing na huurverhoging" : "Geschatte besparing");
  doc.setFontSize(22); doc.setTextColor(99,13,128); doc.text(`${euro(r.netSavings)} / jaar`, margin, y); y += 14;
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(101,93,109);
  const note = "Indicatieve vergelijking van kosten die veranderen door de overstap. Overige elektriciteit, aanschaf, subsidies en onderhoud zijn niet meegerekend. Aan de uitkomst kunnen geen rechten worden ontleend." + (s.cookingOnGas ? " Elektrisch koken: voorlopige, aanpasbare schatting." : "") + (r.lowGas ? " Tapwater en koken zijn begrensd op het gemeten gasverbruik." : "");
  doc.text(doc.splitTextToSize(note, bodyWidth), margin, y);
  doc.addPage(); header("Toelichting op de berekening", 2);
  // Fixed rhythm, even when optional blocks disappear; maximum ten blocks fit on one A4 page.
  y = 41;
  for (const b of explanation(s)) {
    const blockTop = y;
    doc.setTextColor(34,17,41); doc.setFont("helvetica", "bold"); doc.setFontSize(10);
    doc.text(b.title, margin, y); y += 5;
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(99,13,128);
    // Standard PDF fonts do not include the Unicode mathematical minus glyph.
    const formula = doc.splitTextToSize(b.formula.replaceAll("−", "-"), bodyWidth);
    doc.text(formula, margin, y); y += formula.length * 4;
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(101,93,109);
    const description = doc.splitTextToSize(b.description, bodyWidth);
    doc.text(description, margin, y);
    y = blockTop + 23.5;
  }
  return doc.output("blob");
}