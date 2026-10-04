import { describe, expect, it } from 'vitest';
import { validatePropertyDraft } from '@/components/databases/property-dialog';
import { colorForUser, type ProviderSnapshot } from '@/lib/realtime/yjs-provider';
import { normalizeTitleInput } from '../doc-title';
import { saveStateOf } from '../doc-top-bar';

const snap = (s: Partial<ProviderSnapshot>): ProviderSnapshot => ({
  status: 'synced',
  synced: true,
  hasSynced: true,
  unsaved: false,
  canEdit: true,
  ...s,
});

describe('save indicator', () => {
  it.each([
    [snap({}), false, 'saved'],
    [snap({ unsaved: true }), false, 'saving'],
    [snap({}), true, 'saving'],
    [snap({ status: 'offline', synced: false }), false, 'offline'],
    [snap({ status: 'offline', synced: false, unsaved: true }), false, 'offlinePending'],
    [snap({ status: 'connecting', synced: false, hasSynced: false }), false, 'connecting'],
    [snap({ status: 'syncing', synced: false, hasSynced: true, unsaved: true }), false, 'saving'],
    [snap({ status: 'syncing', synced: false, hasSynced: true }), false, 'connecting'],
  ] as const)('%o (title saving: %s) → %s', (state, titleSaving, expected) => {
    expect(saveStateOf(state, titleSaving)).toBe(expected);
  });

  it('works without a provider (databases)', () => {
    expect(saveStateOf(null, false)).toBe('saved');
    expect(saveStateOf(null, true)).toBe('saving');
  });
});

describe('title input', () => {
  it('keeps titles on one line and bounded', () => {
    expect(normalizeTitleInput('a\nb\r\nc\td')).toBe('a b c d');
    expect(normalizeTitleInput('x'.repeat(300))).toHaveLength(255);
  });
});

describe('collaborator colors', () => {
  it('are deterministic per user and valid hex', () => {
    expect(colorForUser('u1')).toBe(colorForUser('u1'));
    expect(colorForUser('u1')).toMatch(/^#[0-9a-f]{6}$/);
    const many = new Set(Array.from({ length: 50 }, (_, i) => colorForUser(`user-${i}`)));
    expect(many.size).toBeGreaterThan(3);
  });
});

describe('property dialog validation', () => {
  const base = {
    name: 'Status',
    type: 'select' as const,
    options: [],
    currency: 'USD',
    numberFormat: 'number',
  };
  it('requires a name and unique, non-empty option names', () => {
    expect(validatePropertyDraft({ ...base, name: ' ' })).toEqual({ name: 'required' });
    expect(
      validatePropertyDraft({ ...base, options: [{ name: 'A' }, { name: ' a ' }, { name: '' }] }),
    ).toEqual({ 'option.1': 'duplicate', 'option.2': 'required' });
    expect(validatePropertyDraft({ ...base, options: [{ name: 'A' }, { name: 'B' }] })).toEqual({});
  });
  it('checks currency codes for currency numbers only', () => {
    const num = { ...base, type: 'number' as const, numberFormat: 'currency' };
    expect(validatePropertyDraft({ ...num, currency: 'eu' })).toEqual({ currency: 'currency' });
    expect(validatePropertyDraft({ ...num, currency: 'EUR' })).toEqual({});
    expect(validatePropertyDraft({ ...num, numberFormat: 'number', currency: '' })).toEqual({});
  });
});
