export interface RegistryMall {
  id: string;
  name: string;
  name_source: string | null;
  aliases: string[];
  district: string | null;
  district_source: string | null;
  side: 'Avrupa' | 'Anadolu' | null;
  address: string | null;
  address_source: string | null;
  lat: number | null;
  lon: number | null;
  coordinates_source: string | null;
  website: string | null;
  website_reached: boolean;
  website_status: string | null;
  status: 'open' | 'closed' | 'renamed' | 'renovating' | 'unknown';
  status_confidence: 'low' | 'medium' | 'high';
  status_evidence: string[];
  status_notes: string[];
  opening_year: number | null;
  grade: 'A' | 'B' | 'C' | 'D' | 'E' | '?';
  grade_basis: string | null;
  grade_needs: string[];
  floor_plan_form: string | null;
  map_platform: string | null;
  evidence: 'corroborated' | 'single_source' | 'lead_only';
  evidence_sources: string[];
  edge_cases: string[];
  sources: Array<{ source: string; ref: string; url: string }>;
  last_verified: string | null;
}

export interface Registry {
  generated: string;
  verification: string;
  osm_data_date: string | null;
  attribution: string[];
  grades: Record<string, string>;
  count: number;
  malls: RegistryMall[];
}

/** The one venue that has an indoor map in Phase 0: fictional, and labelled as such everywhere. */
export const DEMO_MALL = {
  id: 'demo-avm',
  name: 'Demo AVM',
  lat: 40.8,
  lon: 28.9,
} as const;
