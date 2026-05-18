// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kartensets {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    set_name?: string;
    set_code?: string;
    erscheinungsjahr?: number;
    anzahl_karten?: number;
    notizen?: string;
  };
}

export interface PokemonKarten {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    karten_id?: string;
    kartenname?: string;
    pokemon_name?: string;
    kartentyp?: LookupValue;
    seltenheit?: LookupValue;
    kartenset?: string; // applookup -> URL zu 'Kartensets' Record
    beschreibung?: string;
  };
}

export interface Sammlungsstatus {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    anzahl?: number;
    zustand?: LookupValue;
    erwerbsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    kaufpreis?: number;
    lagerort?: string;
    notizen?: string;
    karte?: string; // applookup -> URL zu 'PokemonKarten' Record
  };
}

export const APP_IDS = {
  KARTENSETS: '6a0afd396377028ebc5c0896',
  POKEMON_KARTEN: '6a0afd4241d7df82186a38a2',
  SAMMLUNGSSTATUS: '6a0afd437e2223e0d94928d9',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'pokemon_karten': {
    kartentyp: [{ key: "trainer", label: "Trainer" }, { key: "energie", label: "Energie" }, { key: "pokemon", label: "Pokemon" }],
    seltenheit: [{ key: "common", label: "Common" }, { key: "uncommon", label: "Uncommon" }, { key: "rare", label: "Rare" }, { key: "holo_rare", label: "Holo Rare" }, { key: "ultra_rare", label: "Ultra Rare" }, { key: "secret_rare", label: "Secret Rare" }, { key: "promo", label: "Promo" }],
  },
  'sammlungsstatus': {
    zustand: [{ key: "near_mint", label: "Near Mint" }, { key: "excellent", label: "Excellent" }, { key: "good", label: "Good" }, { key: "mint", label: "Mint" }, { key: "played", label: "Played" }, { key: "poor", label: "Poor" }, { key: "graded", label: "Graded" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kartensets': {
    'set_name': 'string/text',
    'set_code': 'string/text',
    'erscheinungsjahr': 'number',
    'anzahl_karten': 'number',
    'notizen': 'string/textarea',
  },
  'pokemon_karten': {
    'karten_id': 'string/text',
    'kartenname': 'string/text',
    'pokemon_name': 'string/text',
    'kartentyp': 'lookup/select',
    'seltenheit': 'lookup/select',
    'kartenset': 'applookup/select',
    'beschreibung': 'string/textarea',
  },
  'sammlungsstatus': {
    'anzahl': 'number',
    'zustand': 'lookup/select',
    'erwerbsdatum': 'date/date',
    'kaufpreis': 'number',
    'lagerort': 'string/text',
    'notizen': 'string/textarea',
    'karte': 'applookup/select',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKartensets = StripLookup<Kartensets['fields']>;
export type CreatePokemonKarten = StripLookup<PokemonKarten['fields']>;
export type CreateSammlungsstatus = StripLookup<Sammlungsstatus['fields']>;