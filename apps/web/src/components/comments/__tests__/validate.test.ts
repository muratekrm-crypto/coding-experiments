import { describe, expect, it } from 'vitest';
import { LIMITS } from '@nexus/shared';
import { validateComment } from '../composer';
import { doc } from './fixtures';

describe('validateComment (mirrors the API rules)', () => {
  it('rejects blank comments unless they carry attachments or embedded content', () => {
    expect(validateComment(null, 0)).toBe('empty');
    expect(validateComment(doc('   '), 0)).toBe('empty');
    expect(validateComment({ type: 'doc', content: [{ type: 'paragraph' }] }, 0)).toBe('empty');
    expect(validateComment({ type: 'doc', content: [{ type: 'paragraph' }] }, 1)).toBeNull();
    expect(
      validateComment(
        {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'mention', attrs: { id: 'u', label: 'Ada' } }] },
          ],
        },
        0,
      ),
    ).toBeNull();
    expect(validateComment(doc('hi'), 0)).toBeNull();
  });

  it('rejects comments over the length limit', () => {
    expect(validateComment(doc('x'.repeat(LIMITS.commentTextMax)), 0)).toBeNull();
    expect(validateComment(doc('x'.repeat(LIMITS.commentTextMax + 1)), 0)).toBe('tooLong');
  });
});
