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
  return fmtNum0.format(Math.round(v)) + " m3";
}

/**
 * @param {{address:string, state:object, result:object, basisverbruik:number, huurBedrag:number}} data
 * @returns {{blob:Blob, url:string, filename:string, title:string}}
 */
export function buildReportPdf(data) {
  var s = data.state;
  var r = data.result;
  var title = "Besparingsrapportage " + data.address;
  var filename =
    ("Besparingsrapportage_" + data.address)
      .replace(/[\\/:*?"<>|]/g, "")
      .replace(/\s+/g, "_") + ".pdf";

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
    y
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
  row("Huidige energierekening", fmtEUR0.format(r.oudeEnergierekening));
  row("Nieuwe energierekening", fmtEUR0.format(r.nieuweEnergierekening));
  y += 4;

  // ---- Eindresultaat ----
  heading("Eindresultaat");
  if (s.huurverhogingAan) {
    row("Besparing per jaar (zonder huurverhoging)", fmtEUR0.format(r.totaleBesparing), {
      bold: true,
      size: 12,
    });
    row("Huurverhoging per jaar", "- " + fmtEUR0.format(data.huurBedrag));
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
  row("Huurverhoging meegerekend", s.huurverhogingAan ? "Ja" : "Nee");
  y += 8;

  // ---- Constanten (klein) ----
  if (y > 240) {
    doc.addPage();
    y = 25;
  }
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Prijzen & constanten (geavanceerd)", M, y);
  y += 4;
  doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
  doc.line(M, y - 2, W - M, y - 2);

  function smallRow(label, value) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(label, M, y);
    doc.text(String(value), W - M, y, { align: "right" });
    y += 4.6;
  }
  smallRow("Gasprijs", fmtNum2.format(s.gasprijs) + " EUR / m3");
  smallRow("Elektraprijs", fmtNum2.format(s.elektraprijs) + " EUR / kWh");
  smallRow("Omrekenfactor m3 naar kWh", fmtNum2.format(s.omrekenfactor));
  smallRow("Rendement CV", Math.round(s.rendementCV * 100) + "%");
  smallRow("M3 per bewoner", m3(s.m3PerBewoner));
  smallRow("M3 voor koken op gas", m3(s.m3KokenOpGas));

  y += 6;
  doc.setFontSize(7.5);
  var disclaimer = doc.splitTextToSize(
    "Dit is een indicatieve berekening op basis van de ingevoerde en/of ingestelde waarden. Aan de uitkomst kunnen geen rechten worden ontleend. - Comfort Partners | TBI",
    W - 2 * M
  );
  doc.text(disclaimer, M, y);

  var blob = doc.output("blob");
  return {
    blob: blob,
    url: URL.createObjectURL(blob),
    filename: filename,
    title: title,
  };
}
