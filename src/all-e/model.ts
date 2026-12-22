export type Corporation = "" | "ymere" | "alliantie" | "overig";

export interface AllEInput {
  gas: number;
  residents: number;
  cookingOnGas: boolean;
  corporation: Corporation;
  rentMonthly: number;
  gasPrice: number;
  electricityPrice: number;
  gasKwh: number;
  boilerEfficiency: number;
  hotWaterGasPerResident: number;
  cookingGas: number;
  cookingElectricity: number;
  scopHeating: number;
  scopHotWater: number;
  removeGasConnection: boolean;
  gasFixedCosts: number;
}

// SCOP defaults supplied by the owner. Cooking electricity is converted 1:1 from cooking gas
// (37 m³ × 9.77 kWh/m³ = 361.49 kWh). Fixed gas costs are € 350 per year and lapse with All-E.
export const defaults: AllEInput = {
  gas: 1000, residents: 2, cookingOnGas: false,
  corporation: "", rentMonthly: 10, gasPrice: 1.86, electricityPrice: 0.35,
  gasKwh: 9.77, boilerEfficiency: 0.95, hotWaterGasPerResident: 50,
  cookingGas: 37, cookingElectricity: 361.49, scopHeating: 3.9, scopHotWater: 2.2,
  removeGasConnection: true, gasFixedCosts: 350,
};

export function rentForCorporation(corporation: Corporation, custom: number): number {
  if (corporation === "ymere") return 0;
  if (corporation === "alliantie") return 30;
  return Math.max(0, Math.min(35, custom));
}

export function calculateAllE(s: AllEInput) {
  const numeric = [s.gas, s.residents, s.rentMonthly, s.gasPrice, s.electricityPrice,
    s.gasKwh, s.boilerEfficiency, s.hotWaterGasPerResident, s.cookingGas,
    s.cookingElectricity, s.scopHeating, s.scopHotWater, s.gasFixedCosts];
  if (numeric.some(n => !Number.isFinite(n) || n < 0) || s.scopHeating <= 0 ||
    s.scopHotWater <= 0 || s.gasKwh <= 0 || s.boilerEfficiency <= 0 || s.boilerEfficiency > 1) {
    throw new Error("Vul geldige waarden in; SCOP en omrekenfactor moeten groter zijn dan nul.");
  }
  if (!s.corporation) throw new Error("Kies eerst uw woningcorporatie.");
  // Allocate within measured gas use, so small/zero annual consumption never produces negative heat.
  const oldCookingGas = Math.min(s.gas, s.cookingOnGas ? s.cookingGas : 0);
  const hotWaterGas = Math.min(s.residents * s.hotWaterGasPerResident, s.gas - oldCookingGas);
  const heatingGas = s.gas - oldCookingGas - hotWaterGas;
  const heatingElectricity = heatingGas * s.gasKwh * s.boilerEfficiency / s.scopHeating;
  const hotWaterElectricity = hotWaterGas * s.gasKwh * s.boilerEfficiency / s.scopHotWater;
  const cookingElectricity = s.cookingOnGas ? s.cookingElectricity : 0;
  const newGas = 0;
  const connectionRemoved = s.removeGasConnection && newGas === 0 && s.gas > 0;
  const fixedCostSavings = connectionRemoved ? s.gasFixedCosts : 0;
  const extraElectricity = heatingElectricity + hotWaterElectricity + cookingElectricity;
  const electricityCosts = extraElectricity * s.electricityPrice;
  const oldBill = s.gas * s.gasPrice + s.gasFixedCosts;
  const newBill = electricityCosts + newGas * s.gasPrice + (s.gasFixedCosts - fixedCostSavings);
  const savings = oldBill - newBill;
  const rentAnnual = rentForCorporation(s.corporation, s.rentMonthly) * 12;
  return { oldCookingGas, hotWaterGas, heatingGas, heatingElectricity, hotWaterElectricity,
    cookingElectricity, extraElectricity, electricityCosts, newGas, connectionRemoved,
    fixedCostSavings, oldBill, newBill, savings, rentAnnual, netSavings: savings - rentAnnual,
    lowGas: s.gas < s.residents * s.hotWaterGasPerResident + (s.cookingOnGas ? s.cookingGas : 0) };
}

export type AllEResult = ReturnType<typeof calculateAllE>;
export const euro = (n: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
export const number = (n: number) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 0 }).format(n);

export function explanation(s: AllEInput): { title: string; formula: string; description: string }[] {
  return [
    { title: "Gas voor tapwater", formula: "gas tapwater = aantal bewoners × m³ per bewoner", description: "Schatting van het huidige gasgebruik voor warm water, begrensd op het gas dat na koken resteert." },
    { title: "Gas voor ruimteverwarming", formula: `gas verwarming = jaarlijks gasverbruik − gas tapwater${s.cookingOnGas ? " − gas koken" : ""}`, description: "Het resterende gasverbruik wordt toegerekend aan ruimteverwarming; dit kan niet negatief zijn." },
    { title: "Elektriciteit voor ruimteverwarming", formula: "kWh verwarming = gas verwarming × omrekenfactor × rendement CV ÷ SCOP verwarming", description: "De All-E warmtepomp verzorgt alle ruimteverwarming. SCOP beschrijft het gemiddelde seizoensrendement." },
    { title: "Elektriciteit voor tapwater", formula: "kWh tapwater = gas tapwater × omrekenfactor × rendement CV ÷ SCOP tapwater", description: "Tapwater wordt volledig elektrisch verwarmd, met een afzonderlijke SCOP; hiervoor blijft geen gasgebruik over." },
    ...(s.cookingOnGas ? [{ title: "Koken", formula: "extra kWh koken = gas koken (m³) × omrekenfactor (1 op 1)", description: "Bij overstappen van gas naar elektrisch koken wordt het gasverbruik voor koken 1 op 1 omgerekend naar extra elektriciteit (standaard 37 m³ × 9,77 = ca. 361 kWh). Er blijft geen gasgebruik over." }] : []),
    { title: "Extra elektriciteit", formula: `extra kWh = kWh verwarming + kWh tapwater${s.cookingOnGas ? " + kWh koken" : ""}`, description: "Bestaand elektriciteitsverbruik buiten deze toepassingen is niet meegenomen; dat blijft in beide situaties gelijk." },
    { title: "Vaste gaskosten", formula: "besparing vaste gaskosten = ingevoerde vaste kosten, alleen bij beëindigen aansluiting zonder resterend gas", description: "Bij All-E vervalt de gasaansluiting en dus de vaste gaskosten (standaard € 350 per jaar). Pas het bedrag aan naar het echte jaarbedrag, of schakel het beëindigen van de aansluiting uit als de aansluiting blijft bestaan." },
    { title: "Huidige en nieuwe energierekening", formula: "huidig = jaarlijks gas × gasprijs + vaste gaskosten\nnieuw = extra kWh × elektraprijs + resterend gas × gasprijs + resterende vaste gaskosten", description: "Vergelijking van de kosten die door de overstap veranderen; dit is niet de volledige energierekening van de woning." },
    { title: "Besparing", formula: "besparing = huidige energierekening − nieuwe energierekening", description: "Een negatieve uitkomst betekent dat de berekende jaarlijkse kosten toenemen." },
    ...(rentForCorporation(s.corporation, s.rentMonthly) > 0 ? [{ title: "Besparing na huurverhoging", formula: "jaarbedrag huurverhoging = maandbedrag × 12\nbesparing na huurverhoging = besparing − jaarbedrag huurverhoging", description: "De gekozen maandelijkse huurverhoging wordt altijd naar een jaarbedrag omgerekend." }] : []),
  ];
}