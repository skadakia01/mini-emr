// Practice fee schedule (cents). Codes are CPT/HCPCS; descriptions are our own short labels.
export const FEE_SCHEDULE = [
  { code: "99202", description: "New patient visit, straightforward", priceCents: 9500 },
  { code: "99203", description: "New patient visit, low complexity", priceCents: 14000 },
  { code: "99204", description: "New patient visit, moderate complexity", priceCents: 21000 },
  { code: "99212", description: "Established patient visit, straightforward", priceCents: 7000 },
  { code: "99213", description: "Established patient visit, low complexity", priceCents: 11000 },
  { code: "99214", description: "Established patient visit, moderate complexity", priceCents: 16000 },
  { code: "99396", description: "Preventive visit, established, 40–64", priceCents: 19000 },
  { code: "99441", description: "Telephone / telehealth evaluation", priceCents: 6000 },
  { code: "36415", description: "Venipuncture (blood draw)", priceCents: 1500 },
  { code: "83036", description: "Hemoglobin A1c", priceCents: 3500 },
  { code: "90471", description: "Immunization administration", priceCents: 2500 },
  { code: "93000", description: "Electrocardiogram with interpretation", priceCents: 4500 },
] as const
