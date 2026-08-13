export declare function buildReportPdf(data: {
  address: string;
  state: Record<string, number | boolean>;
  result: Record<string, number>;
  basisverbruik: number;
}): { blob: Blob; url: string; filename: string; title: string };
