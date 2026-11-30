/**
 * Street addresses that change with the country. India asks for a state and a 6-digit PIN code,
 * the US for a state and a ZIP code, and so on. Countries without a specific format get a
 * general form. Shared by the browser and the server.
 */

export type AddressParts = {
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
};

export type AddressFieldKey = keyof AddressParts;

export type AddressFieldSpec = {
  key: AddressFieldKey;
  label: string;
  required: boolean;
  placeholder?: string;
  hint?: string;
  maxLength: number;
  /** Fixed choices, shown as a dropdown. */
  options?: string[];
  pattern?: RegExp;
  patternMessage?: string;
};

export type AddressFormat = {
  fields: AddressFieldSpec[];
  /** Used when the country has no specific rules. */
  general: boolean;
};

const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

const US_STATES = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia",
  "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine",
  "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada",
  "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon",
  "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia",
  "Washington", "West Virginia", "Wisconsin", "Wyoming",
];

const CA_PROVINCES = [
  "Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Northwest Territories",
  "Nova Scotia", "Nunavut", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Yukon",
];

const AU_STATES = [
  "Australian Capital Territory", "New South Wales", "Northern Territory", "Queensland", "South Australia", "Tasmania",
  "Victoria", "Western Australia",
];

const AE_EMIRATES = ["Abu Dhabi", "Ajman", "Dubai", "Fujairah", "Ras Al Khaimah", "Sharjah", "Umm Al Quwain"];

const line1 = (label: string): AddressFieldSpec => ({ key: "line1", label, required: true, maxLength: 200 });
const line2 = (label: string): AddressFieldSpec => ({ key: "line2", label, required: false, maxLength: 200 });
const city = (label: string): AddressFieldSpec => ({ key: "city", label, required: true, maxLength: 100 });

const FORMATS: Record<string, AddressFormat> = {
  IN: {
    general: false,
    fields: [
      line1("Building, street and area"),
      line2("Landmark (optional)"),
      city("City or town"),
      { key: "region", label: "State or union territory", required: true, options: INDIAN_STATES, maxLength: 100 },
      {
        key: "postalCode",
        label: "PIN code",
        required: true,
        placeholder: "560001",
        maxLength: 6,
        pattern: /^[1-9][0-9]{5}$/,
        patternMessage: "Enter a 6-digit PIN code, for example 560001.",
      },
    ],
  },
  US: {
    general: false,
    fields: [
      line1("Street address"),
      line2("Apartment, suite or unit (optional)"),
      city("City"),
      { key: "region", label: "State", required: true, options: US_STATES, maxLength: 100 },
      {
        key: "postalCode",
        label: "ZIP code",
        required: true,
        placeholder: "10001",
        maxLength: 10,
        pattern: /^\d{5}(-\d{4})?$/,
        patternMessage: "Enter a 5-digit ZIP code, for example 10001.",
      },
    ],
  },
  GB: {
    general: false,
    fields: [
      line1("Address line 1"),
      line2("Address line 2 (optional)"),
      city("Town or city"),
      { key: "region", label: "County (optional)", required: false, maxLength: 100 },
      {
        key: "postalCode",
        label: "Postcode",
        required: true,
        placeholder: "SW1A 1AA",
        maxLength: 10,
        pattern: /^[A-Za-z]{1,2}\d[A-Za-z\d]? ?\d[A-Za-z]{2}$/,
        patternMessage: "Enter a postcode like SW1A 1AA.",
      },
    ],
  },
  CA: {
    general: false,
    fields: [
      line1("Street address"),
      line2("Unit or suite (optional)"),
      city("City"),
      { key: "region", label: "Province or territory", required: true, options: CA_PROVINCES, maxLength: 100 },
      {
        key: "postalCode",
        label: "Postal code",
        required: true,
        placeholder: "K1A 0B1",
        maxLength: 7,
        pattern: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/,
        patternMessage: "Enter a postal code like K1A 0B1.",
      },
    ],
  },
  AU: {
    general: false,
    fields: [
      line1("Street address"),
      line2("Unit or suite (optional)"),
      city("Suburb or town"),
      { key: "region", label: "State or territory", required: true, options: AU_STATES, maxLength: 100 },
      {
        key: "postalCode",
        label: "Postcode",
        required: true,
        placeholder: "2000",
        maxLength: 4,
        pattern: /^\d{4}$/,
        patternMessage: "Enter a 4-digit postcode, for example 2000.",
      },
    ],
  },
  AE: {
    general: false,
    fields: [
      line1("Building name, street and area"),
      line2("Landmark (optional)"),
      city("City"),
      { key: "region", label: "Emirate", required: true, options: AE_EMIRATES, maxLength: 100 },
    ],
  },
};

/** Countries without a specific format: a general address form. */
const GENERAL: AddressFormat = {
  general: true,
  fields: [
    line1("Address line 1"),
    line2("Address line 2 (optional)"),
    city("City or town"),
    { key: "region", label: "State, province or region (optional)", required: false, maxLength: 100 },
    { key: "postalCode", label: "Postal code (optional)", required: false, maxLength: 20 },
  ],
};

/** The postal code comes first, so it can fill in the city and state before the person types them. */
function postalFirst(format: AddressFormat): AddressFormat {
  const postal = format.fields.find((f) => f.key === "postalCode");
  if (!postal) return format;
  return { ...format, fields: [postal, ...format.fields.filter((f) => f.key !== "postalCode")] };
}

export function addressFormatFor(country: string): AddressFormat {
  return postalFirst(FORMATS[country] ?? GENERAL);
}

export const EMPTY_ADDRESS: AddressParts = { line1: "", line2: "", city: "", region: "", postalCode: "" };

/** Checks the parts against the country's rules. Keys are the field names, e.g. "postalCode". */
export function validateAddress(country: string, parts: AddressParts): Partial<Record<AddressFieldKey, string>> {
  const errors: Partial<Record<AddressFieldKey, string>> = {};
  for (const spec of addressFormatFor(country).fields) {
    const value = parts[spec.key].trim();
    if (!value) {
      if (spec.required) errors[spec.key] = `Enter ${spec.label.replace(/ \(optional\)$/, "").toLowerCase()}.`;
      continue;
    }
    if (value.length > spec.maxLength) errors[spec.key] = `Use ${spec.maxLength} characters or fewer.`;
    else if (spec.options && !spec.options.includes(value)) errors[spec.key] = "Choose an option from the list.";
    else if (spec.pattern && !spec.pattern.test(value)) errors[spec.key] = spec.patternMessage ?? "Check this value.";
  }
  return errors;
}

/** Finds the list entry that matches a place name from the map, e.g. "Karnataka" for the India list. */
export function matchRegion(country: string, value: string): string | undefined {
  const spec = addressFormatFor(country).fields.find((f) => f.key === "region");
  const v = value.trim().toLowerCase();
  if (!v) return undefined;
  if (!spec?.options) return value.trim();
  return (
    spec.options.find((o) => o.toLowerCase() === v) ??
    spec.options.find((o) => v.includes(o.toLowerCase()) || o.toLowerCase().includes(v))
  );
}

/**
 * Turns a map lookup (OpenStreetMap Nominatim "address" object) into address parts.
 * Only fills what the map knows. The person can correct anything before saving.
 */
export function partsFromMap(country: string, a: Record<string, string | undefined>): Partial<AddressParts> {
  const road = [a.house_number, a.road].filter(Boolean).join(" ");
  const line1 = road || a.neighbourhood || a.suburb || "";
  const line2 = road ? a.neighbourhood || a.suburb || "" : "";
  const city = a.city || a.town || a.village || a.municipality || a.county || "";
  const regionRaw = a.state || a.region || a.province || a.county || "";
  return {
    line1: line1 || undefined,
    line2: line2 || undefined,
    city: city || undefined,
    region: regionRaw ? matchRegion(country, regionRaw) : undefined,
    postalCode: a.postcode || undefined,
  };
}

/** One line for display and storage, e.g. "12 Park Street, Bengaluru, Karnataka, 560001, India". */
export function formatAddress(countryName: string, parts: AddressParts): string {
  return [parts.line1, parts.line2, parts.city, parts.region, parts.postalCode, countryName]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");
}
