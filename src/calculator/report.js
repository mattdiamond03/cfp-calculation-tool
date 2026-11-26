import { jsPDF } from "jspdf";

var PURPLE = [99, 13, 128];
var INK = [34, 17, 41];
var MUTED = [101, 93, 109];
var LINE = [228, 217, 233];

var fmtEUR0 = new Intl.NumberFormat("nl-NL", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
var fmtNum0 = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 0 });
var fmtNum2 = new Intl.NumberFormat("nl-NL", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});

function m3(v) {
  return fmtNum0.format(Math.round(v)) + " m³";
}

/**
 * @param {{address:string, state:object, result:object, basisverbruik:number}} data
 * @returns {{blob:Blob, url:string, filename:string, title:string}}
 */
export function buildReportPdf(data) {
  var s = data.state;
  var r = data.result;
  var title = "Besparingsrapportage " + data.address;
  var filename = ("Besparingsrapportage_" + data.address).replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_") + ".pdf";

  var doc = new jsPDF({ unit: "mm", format: "a4" });
  var W = 210;
  var M = 18;
  var y = 0;

  // header band
  doc.setFillColor(PURPLE[0], PURPLE[1], PURPLE[2]);
  doc.rect(0, 0, W, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("COMFORT PARTNERS | TBI", M, 12);
  doc.setFontSize(15);
  var titleLines = doc.splitTextToSize(title, W - 2 * M);
  doc.text(titleLines[0], M, 22);
  y = 40;

  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    "Opgesteld op " +
      new Date().toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    M,
    y,
  );
  y += 10;

  function heading(text) {
    if (y > 260) {
      doc.addPage();
      y = 25;
    }
    doc.setTextColor(PURPLE[0], PURPLE[1], PURPLE[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(text, M, y);
    y += 2.5;
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
    doc.line(M, y, W - M, y);
    y += 6;
  }

  function row(label, value, opts) {
    var size = (opts && opts.size) || 10;
    var bold = opts && opts.bold;
    if (y > 275) {
      doc.addPage();
      y = 25;
    }
    doc.setFontSize(size);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(label, M, y);
    doc.text(String(value), W - M, y, { align: "right" });
    y += size * 0.55 + 2.4;
  }

  // ---- Stap 1 & 2 ----
  heading("Uw invoer (stap 1 & 2)");
  row("Jaarlijks gasverbruik", m3(s.gasverbruik));
  row("Aantal bewoners", String(s.aantalBewoners));
  row("Koken op gas", s.kokenOpGas ? "Ja" : "Nee");
  row("Berekend basisverbruik", m3(data.basisverbruik));
  y += 4;

  // ---- Berekening ----
  heading("Berekening");
  row("Gasverbruik nu", m3(r.gasverbruikTotaal));
  row("Gasverbruik na installatie", m3(r.nieuweGasverbruikTotaal));
  row("Vermindering gasverbruik", m3(r.verminderingGasverbruik));
  row("Huidige energierekening (schatting)", fmtEUR0.format(r.oudeEnergierekening));
  row("Nieuwe energierekening", fmtEUR0.format(r.nieuweEnergierekening));
  y += 4;

  // ---- Eindresultaat ----
  heading("Eindresultaat");
  if (s.huurverhogingAan) {
    row("Besparing per jaar (zonder huurverhoging)", fmtEUR0.format(r.totaleBesparing), {
      bold: true,
      size: 12,
    });
    row(
      "Huurverhoging per jaar (" + fmtEUR0.format(s.huurverhogingBedrag) + " per maand)",
      "- " + fmtEUR0.format(s.huurverhogingBedrag * 12),
    );
    row("Besparing per jaar (na huurverhoging)", fmtEUR0.format(r.besparingNaHuur), {
      bold: true,
      size: 12,
    });
  } else {
    row("Besparing per jaar (zonder huurverhoging)", fmtEUR0.format(r.totaleBesparing), {
      bold: true,
      size: 12,
    });
  }
  y += 6;

  // ---- Instellingen ----
  heading("Gebruikte instellingen");
  row("Dekkingsgraad warmtepomp", Math.round(s.dekkingsgraad * 100) + "%");
  row("COP warmtepomp", s.cop.toFixed(1).replace(".", ","));
  row(
    "Huurverhoging meegerekend",
    s.huurverhogingAan ? "Ja (" + fmtEUR0.format(s.huurverhogingBedrag) + " per maand)" : "Nee",
  );
  y += 8;

  // ---- Constanten (klein) ----
  if (y > 240) {
    doc.addPage();
    y = 25;
  }
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Prijzen & constanten", M, y);
  y += 2.5;
  doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
  doc.line(M, y, W - M, y);
  y += 6;

  function smallRow(label, value) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(label, M, y);
    doc.text(String(value), W - M, y, { align: "right" });
    y += 5.2;
  }
  smallRow("Gasprijs", fmtNum2.format(s.gasprijs) + " EUR / m³");
  smallRow("Elektraprijs", fmtNum2.format(s.elektraprijs) + " EUR / kWh");
  smallRow("Omrekenfactor m³ naar kWh", fmtNum2.format(s.omrekenfactor));
  smallRow("Rendement CV", Math.round(s.rendementCV * 100) + "%");
  smallRow("Gasverbruik voor Tapwater per bewoner per jaar (M³)", m3(s.m3PerBewoner));
  smallRow("Gasverbruik voor koken op gas per jaar (M³)", m3(s.m3KokenOpGas));

  y += 6;
  doc.setFontSize(7.5);
  var disclaimer = doc.splitTextToSize(
    "Dit is een indicatieve berekening op basis van de ingevoerde en/of ingestelde waarden. Aan de uitkomst kunnen geen rechten worden ontleend. - Comfort Partners | TBI",
    W - 2 * M,
  );
  doc.text(disclaimer, M, y);

  // ---- Pagina 2: toelichting op de berekening ----
  doc.addPage();
  y = 0;
  doc.setFillColor(PURPLE[0], PURPLE[1], PURPLE[2]);
  doc.rect(0, 0, W, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("COMFORT PARTNERS | TBI", M, 12);
  doc.setFontSize(15);
  doc.text("Toelichting op de berekening", M, 22);
  y = 42;

  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  var intro = doc.splitTextToSize(
    "Hieronder staat per variabele uit de sectie 'Berekening' beschreven hoe deze wordt bepaald, met als doel om extra toelichting te geven bij de toegepaste rekenmethode.",
    W - 2 * M,
  );
  doc.text(intro, M, y);
  y += intro.length * 4.6 + 6;

  var TERM_LEAD = 5.6;
  var FORMULA_LEAD = 4.8;
  var BODY_LEAD = 4.65;
  var BLOCK_GAP = 4.9;

  function explain(term, formula, text) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    var body = doc.splitTextToSize(text, W - 2 * M);
    var needed = TERM_LEAD + (formula ? FORMULA_LEAD : 0) + body.length * BODY_LEAD + BLOCK_GAP;
    if (y + needed > 288) {
      doc.addPage();
      y = 25;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.8);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(term, M, y);
    y += TERM_LEAD;
    if (formula) {
      doc.setFont("courier", "bold");
      doc.setFontSize(8.4);
      doc.setTextColor(PURPLE[0], PURPLE[1], PURPLE[2]);
      var fl = doc.splitTextToSize(formula, W - 2 * M);
      doc.text(fl, M, y);
      y += fl.length * FORMULA_LEAD;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(body, M, y);
    y += body.length * BODY_LEAD + BLOCK_GAP;
  }

  explain(
    "Basisverbruik",
    s.kokenOpGas
      ? "basisverbruik = (aantal bewoners x m3 per bewoner) + (m3 voor koken op gas)"
      : "basisverbruik = (aantal bewoners x m3 per bewoner)",
    s.kokenOpGas
      ? "Het deel van het gasverbruik dat niet met verwarmen te maken heeft: warm water per bewoner plus het gas voor koken. Dit deel verandert niet door de warmtepomp."
      : "Het deel van het gasverbruik dat niet met verwarmen te maken heeft: warm water per bewoner. Er wordt niet op gas gekookt, dus die term telt niet mee. Dit deel verandert niet door de warmtepomp.",
  );

  explain(
    "Gasverbruik nu",
    "gasverbruik nu = ingevoerd jaarlijks gasverbruik",
    "Het huidige totale gasverbruik per jaar zoals ingevoerd in stap 1. Hierin zitten zowel verwarming als het basisverbruik.",
  );

  explain(
    "Gasverbruik voor verwarming",
    "gas voor verwarming = gasverbruik nu - basisverbruik",
    "Het deel van het gasverbruik dat naar ruimteverwarming gaat. Alleen dit deel kan door de warmtepomp worden overgenomen.",
  );

  explain(
    "Gasverbruik na installatie",
    "gas na installatie = basisverbruik + (gas voor verwarming x (1 - dekkingsgraad))",
    "De warmtepomp neemt een deel van de warmtevraag over: de dekkingsgraad. Het resterende deel van de verwarming blijft op gas, plus het volledige basisverbruik.",
  );

  explain(
    "Vermindering gasverbruik",
    "vermindering = gasverbruik nu - gasverbruik na installatie",
    "Het aantal kubieke meters gas dat per jaar wordt bespaard doordat de warmtepomp een deel van de verwarming overneemt.",
  );

  explain(
    "Extra elektriciteitsverbruik",
    "extra elektra (kWh) = vermindering gas (m3) x omrekenfactor x rendement CV / COP",
    "Het bespaarde gas wordt eerst omgerekend naar warmte in kWh (omrekenfactor m3 naar kWh, gecorrigeerd voor het rendement van de CV-ketel). Die warmte levert de warmtepomp; hoeveel stroom dat kost volgt uit de COP (het aantal kWh warmte per kWh stroom).",
  );

  explain(
    "Huidige energierekening (schatting)",
    "huidige rekening = gasverbruik nu x gasprijs",
    "De jaarlijkse energiekosten voor gas in de huidige situatie, op basis van de ingestelde gasprijs per m3.",
  );

  explain(
    "Nieuwe energierekening",
    "nieuwe rekening = (gas na installatie x gasprijs) + (extra elektra x elektraprijs)",
    "De jaarlijkse energiekosten na installatie: het resterende gasverbruik tegen de gasprijs, plus de extra stroom voor de warmtepomp tegen de elektraprijs.",
  );

  explain(
    "Besparing per jaar",
    "besparing = huidige rekening - nieuwe rekening",
    "Het verschil tussen de huidige en de nieuwe energierekening op jaarbasis.",
  );

  if (s.huurverhogingAan) {
    explain(
      "Besparing na huurverhoging",
      "besparing na huur = besparing - (huurverhoging per maand x 12)",
      "De huurverhoging wordt ingesteld als maandbedrag (" +
        fmtEUR0.format(s.huurverhogingBedrag) +
        " per maand). Dat bedrag wordt maal 12 gedaan tot een jaarbedrag van " +
        fmtEUR0.format(s.huurverhogingBedrag * 12) +
        " en vervolgens van de jaarlijkse besparing afgetrokken.",
    );
  }

  var blob = doc.output("blob");
  return {
    blob: blob,
    url: URL.createObjectURL(blob),
    filename: filename,
    title: title,
  };
}
