import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { extractMessageMentions, mentionToken, renderMessageText } from '../src/utils/mentions.js';

const A = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const B = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5c';

describe('message mentions', () => {
  it('extracts ids in order without duplicates', () => {
    expect(extractMessageMentions(`hi <@${A}> and <@${B}>, again <@${A}>`)).toEqual([A, B]);
  });

  it('normalizes case', () => {
    expect(extractMessageMentions(`<@${A.toUpperCase()}>`)).toEqual([A]);
  });

  it('ignores malformed tokens', () => {
    expect(extractMessageMentions('<@not-a-uuid> <@> @someone <@0190a1b2>')).toEqual([]);
  });

  it('caps the number of mentions', () => {
    const ids = Array.from(
      { length: 60 },
      (_, i) => `0190a1b2-c3d4-7e5f-8a9b-${i.toString(16).padStart(12, '0')}`,
    );
    expect(extractMessageMentions(ids.map(mentionToken).join(' '))).toHaveLength(50);
  });

  it('renders names and falls back for unknown users', () => {
    const names = new Map([[A, 'Ada']]);
    expect(renderMessageText(`ping <@${A}> <@${B}>`, names)).toBe('ping @Ada @unknown');
  });

  it('every token produced by mentionToken is extracted back (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.uuid(), { maxLength: 10 }),
        fc.array(fc.string({ maxLength: 20 }), { maxLength: 10 }),
        (ids, filler) => {
          const body = ids.map((id, i) => `${filler[i] ?? ''}${mentionToken(id)}`).join(' ');
          const expected = [...new Set(ids.map((id) => id.toLowerCase()))];
          expect(extractMessageMentions(body)).toEqual(expected);
        },
      ),
    );
  });
});
