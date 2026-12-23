/** The names used in the data are the official ones. These are the ones people say. */
const SHORT_NAMES: Record<string, string> = {
  "Brunei Darussalam": "Brunei",
  "Congo, the Democratic Republic of the": "DR Congo",
  "Democratic Republic of Congo": "Congo",
  "German Democratic Republic": "East Germany",
  "Holy See (Vatican City State)": "Vatican",
  "Iran, Islamic Republic of": "Iran",
  "Korea, Democratic People's Republic of": "North Korea",
  "Korea, Republic of": "South Korea",
  "Lao People's Democratic Republic": "Laos",
  "Macedonia, the former Yugoslav Republic of": "North Macedonia",
  "Micronesia, Federated States of": "Micronesia",
  "Moldova, Republic of": "Moldova",
  "Palestine, State of": "Palestine",
  Swaziland: "Eswatini",
  "Syrian Arab Republic": "Syria",
  "Tanzania, United Republic of": "Tanzania",
  "Union of South Africa": "South Africa",
  "United States of America": "United States",
  "Viet Nam": "Vietnam",
};

export function formatCountry(name: string): string {
  return SHORT_NAMES[name] ?? name;
}

export interface CountryOption {
  value: string;
  label: string;
}

/** Options for a select, in the order of the names people see. */
export function countryOptions(names: string[]): CountryOption[] {
  return names
    .map((name) => ({ value: name, label: formatCountry(name) }))
    .sort((one, other) => one.label.localeCompare(other.label));
}

/** Continents that the data leaves as "Unknown". */
export const MISSING_CONTINENTS: Record<string, string> = {
  "European Union": "Europe",
  "Holy See (Vatican City State)": "Europe",
  "Palestine, State of": "Asia",
  Seychelles: "Africa",
};

/** Names that speakers use and the data has no code for, with the country they mean today. */
export const SPOKEN_NAMES: Record<string, string> = {
  Antigua: "ATG",
  Bosnia: "BIH",
  Burma: "MMR",
  "Côte": "CIV",
  "East Timor": "TLS",
  Kampuchea: "KHM",
  Kosovo: "XKX",
  Micronesia: "FSM",
  Rhodesia: "ZWE",
  "South West Africa": "NAM",
  "Southern Rhodesia": "ZWE",
  "Soviet Union's": "RUS",
  "the Republic of Moldova": "MDA",
  "the United  States": "USA",
  "the United Arab Republic": "EGY",
  Timor: "TLS",
  Trinidad: "TTO",
  Turkey: "TUR",
  Zaire: "COD",
};
