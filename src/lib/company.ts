/**
 * Legal entity behind TrackBoost, shown in the footer and legal pages.
 * Fill in kvk, vat and email when known; empty values are simply not shown.
 */
export const COMPANY = {
  legalName: "Blender Den Haag B.V.",
  tradeName: "TrackBoost",
  street: "Azaleastraat 27",
  postcode: "2565 CC",
  city: "Den Haag",
  country: "the Netherlands",
  kvk: "72568089",
  vat: "NL859156059B01",
  email: "info@trackboost.nl",
} as const;

export const companyAddress = `${COMPANY.street}, ${COMPANY.postcode} ${COMPANY.city}, ${COMPANY.country}`;

/** One sentence identifying the company, for legal pages. */
export function companyLine() {
  const extra = [COMPANY.kvk && `Chamber of Commerce (KvK) no. ${COMPANY.kvk}`, COMPANY.vat && `VAT no. ${COMPANY.vat}`, COMPANY.email && `email ${COMPANY.email}`].filter(Boolean);
  return `${COMPANY.tradeName} is a trade name of ${COMPANY.legalName}, ${companyAddress}${extra.length ? ` (${extra.join(", ")})` : ""}.`;
}
