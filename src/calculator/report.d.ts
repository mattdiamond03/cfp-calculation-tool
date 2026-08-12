export declare function buildReportPdf(data: {
  address: string;
  state: Record<string, number | boolean>;
  result: Record<string, number>;
  basisverbruik: number;
  huurBedrag: number;
}): { blob: Blob; url: string; filename: string; title: string };
