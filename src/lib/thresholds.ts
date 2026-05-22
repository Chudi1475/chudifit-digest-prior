export const THRESHOLDS = {
  woWDeltaFlag: 20,
  refundRateMax: 0.05,
  attendanceFloor: 0.7,
  reachFloor: 10_000,
  inquiryDeltaFlag: 30,
  ghostingDays: 7,
  adherenceFloor: 0.5,
  anomalyZ: 2,
  quarterlyTargetSafetyPct: 0.75,
  digestWordCountMin: 250,
  digestWordCountMax: 450,
} as const;

export const ROSTER = [
  "Cody",
  "Dae",
  "Freilin",
  "Jay",
  "Mister",
  "Shaan",
  "Victor",
  "Izunna",
] as const;

export const BRAND_PARTNERS = ["Prozis", "DFYNE", "AYBL"] as const;
