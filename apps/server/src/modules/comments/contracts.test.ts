import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LIMITS } from '@nexus/shared';
import { commentsContract } from '@nexus/shared/contracts';

const { createCommentBody, emojiSchema, updateCommentBody } = commentsContract;

const doc = (...content: unknown[]) => ({ type: 'doc', content });
const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

describe('emojiSchema', () => {
  it.each(['👍', '🎉', '👨\u200D👩\u200D👧\u200D👦', '❤️', ':ship:', '+1', 'ok'])(
    'accepts %s',
    (emoji) => {
      expect(emojiSchema.safeParse(emoji).success).toBe(true);
    },
  );

  it.each([
    ['empty', ''],
    ['space', '👍 👍'],
    ['newline', 'a\nb'],
    ['tab', '\t'],
    ['NUL', 'a\u0000'],
    ['bidi override', '\u202Eabc'],
    ['zero-width space', 'a\u200Bb'],
    ['too long', 'x'.repeat(LIMITS.emojiMax + 1)],
  ])('rejects %s', (_label, emoji) => {
    expect(emojiSchema.safeParse(emoji).success).toBe(false);
  });

  it('never accepts a string containing whitespace (property)', () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 10 }),
        fc.constantFrom(' ', '\n', '\u00A0', '\u3000', '\u2028'),
        fc.string({ maxLength: 10 }),
        (a, ws, b) => {
          expect(emojiSchema.safeParse(`${a}${ws}${b}`).success).toBe(false);
        },
      ),
    );
  });
});

describe('comment bodies', () => {
  it('accepts text, mentions-only and attachment-only comments', () => {
    expect(createCommentBody.safeParse({ body: doc(para('hi')) }).success).toBe(true);
    expect(
      createCommentBody.safeParse({
        body: doc({
          type: 'paragraph',
          content: [
            {
              type: 'mention',
              attrs: { id: '0190a2b4-1c2d-7e3f-8a4b-5c6d7e8f9a0b', label: 'Ada' },
            },
          ],
        }),
      }).success,
    ).toBe(true);
    expect(
      createCommentBody.safeParse({
        body: doc({ type: 'paragraph' }),
        attachmentIds: ['0190a2b4-1c2d-7e3f-8a4b-5c6d7e8f9a0b'],
      }).success,
    ).toBe(true);
  });

  it('rejects empty, oversized, unknown keys and HTML-ish payloads', () => {
    expect(createCommentBody.safeParse({ body: doc(para('   ')) }).success).toBe(false);
    expect(createCommentBody.safeParse({ body: doc({ type: 'paragraph' }) }).success).toBe(false);
    expect(
      createCommentBody.safeParse({ body: doc(para('x'.repeat(LIMITS.commentTextMax + 1))) })
        .success,
    ).toBe(false);
    expect(
      createCommentBody.safeParse({ body: doc(para('hi')), authorId: 'someone' }).success,
    ).toBe(false);
    expect(createCommentBody.safeParse({ body: '<p>hi</p>' }).success).toBe(false);
    expect(updateCommentBody.safeParse({ body: doc(para('hi')), parentId: null }).success).toBe(
      false,
    );
  });

  it('strips unsafe link targets while keeping the text', () => {
    const parsed = createCommentBody.parse({
      body: doc({
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'click',
            marks: [{ type: 'link', attrs: { href: 'javascript:x' } }],
          },
        ],
      }),
    });
    expect(parsed.body).toEqual(doc(para('click')));
  });
});
