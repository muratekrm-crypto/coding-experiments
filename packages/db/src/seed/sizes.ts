export interface SeedSize {
  orgs: number;
  users: number;
  teams: number;
  projects: number;
  issues: number;
  comments: number;
  messages: number;
  notifications: number;
  documentsPerOrg: number;
  databaseRowsPerDatabase: number;
}

/**
 * Dataset presets. `small` is the default for development and E2E (seconds);
 * `medium` exercises pagination and indexes; `large` is the opt-in benchmark dataset.
 */
export const SEED_SIZES: Readonly<Record<'small' | 'medium' | 'large', SeedSize>> = {
  small: {
    orgs: 3,
    users: 24,
    teams: 7,
    projects: 12,
    issues: 400,
    comments: 800,
    messages: 1_500,
    notifications: 300,
    documentsPerOrg: 12,
    databaseRowsPerDatabase: 30,
  },
  medium: {
    orgs: 10,
    users: 150,
    teams: 50,
    projects: 150,
    issues: 5_000,
    comments: 12_000,
    messages: 25_000,
    notifications: 3_000,
    documentsPerOrg: 30,
    databaseRowsPerDatabase: 150,
  },
  large: {
    orgs: 25,
    users: 500,
    teams: 150,
    projects: 500,
    issues: 20_000,
    comments: 50_000,
    messages: 100_000,
    notifications: 10_000,
    documentsPerOrg: 60,
    databaseRowsPerDatabase: 400,
  },
};

export type SeedSizeName = keyof typeof SEED_SIZES;

export function isSeedSizeName(v: string): v is SeedSizeName {
  return v === 'small' || v === 'medium' || v === 'large';
}
