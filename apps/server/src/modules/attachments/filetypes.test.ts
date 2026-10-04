import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { assertSafeKey } from '../../storage/driver';
import {
  claimedKind,
  contentDisposition,
  decideKind,
  extensionOf,
  FILENAME_MAX,
  isInlineAllowed,
  looksLikeText,
  responseContentType,
  sanitizeFilename,
  storageKeyFor,
  withExtension,
} from './filetypes';

const text = (s: string) => ({ head: new TextEncoder().encode(s), complete: true });
const codePoints = (s: string) => Array.from(s).length;

/**
 * Characters that matter for filename safety (separators, dots, whitespace, C0/C1 controls,
 * bidi overrides, lone surrogates, astral code points) mixed with ordinary text. Much faster
 * than `unit: 'binary'` (whose generation alone took seconds) and more adversarial.
 */
const filenameChar = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.constantFrom(
      '/',
      '\\',
      '.',
      ' ',
      '\t',
      '\n',
      '\u0000',
      '\u001f',
      '\u007f',
      '\u0085',
      '\u200b',
      '\u202e',
      '\u2066',
      '\ufeff',
      '\ud800',
      '\udfff',
      '😀',
      '𝄞',
      'é',
      'e\u0301',
    ),
  },
  { weight: 7, arbitrary: fc.string({ unit: 'grapheme-ascii', minLength: 1, maxLength: 1 }) },
);

describe('sanitizeFilename', () => {
  it.each([
    ['../../etc/passwd', 'passwd'],
    ['..\\..\\windows\\system32\\evil.exe', 'evil.exe'],
    ['/abs/path/report.pdf', 'report.pdf'],
    ['  spaced \t\n name .txt  ', 'spaced name .txt'],
    ['in\u0000voice\u0007.pdf', 'invoice.pdf'],
    ['photo\u202Egnp.exe', 'photognp.exe'], // right-to-left override spoofing "exe.png"
    ['zero\u200Bwidth.md', 'zerowidth.md'],
    ['trailing dots...', 'trailing dots'],
    ['..', 'file'],
    ['.', 'file'],
    ['', 'file'],
    [null, 'file'],
    ['\u0001\u0002', 'file'],
    ['Ünïcödé résumé.docx', 'Ünïcödé résumé.docx'],
  ])('%j → %j', (raw, expected) => {
    expect(sanitizeFilename(raw)).toBe(expected);
  });

  it('truncates to 255 code points keeping the extension', () => {
    const name = `${'é'.repeat(400)}.pdf`;
    const out = sanitizeFilename(name);
    expect(codePoints(out)).toBe(FILENAME_MAX);
    expect(out.endsWith('.pdf')).toBe(true);
  });

  it('never splits a surrogate pair when truncating', () => {
    const out = sanitizeFilename('😀'.repeat(300));
    expect(codePoints(out)).toBe(FILENAME_MAX);
    expect(out).toBe('😀'.repeat(FILENAME_MAX));
  });

  it('produces a safe, bounded, non-empty basename for any input (property)', () => {
    fc.assert(
      // Boolean predicate: fast-check reports the counterexample itself.
      fc.property(fc.string({ unit: filenameChar, maxLength: 600 }), (raw) => {
        const out = sanitizeFilename(raw);
        return (
          out.length > 0 &&
          codePoints(out) <= FILENAME_MAX &&
          !/[\\/]/.test(out) &&
          // eslint-disable-next-line no-control-regex
          !/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/.test(out) &&
          !/^\s|\s$/.test(out) &&
          !/^\.+$/.test(out)
        );
      }),
      { numRuns: 500 },
    );
  });

  it('is idempotent (property)', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 300 }), (raw) => {
        const once = sanitizeFilename(raw);
        expect(sanitizeFilename(once)).toBe(once);
      }),
      { numRuns: 500 },
    );
  });
});

describe('claimedKind', () => {
  it.each(['page.html', 'x.htm', 'logo.svg', 'app.js', 'setup.exe', 'a.tar.gz', 'b.sh'])(
    'rejects %s by extension',
    (name) => {
      expect(claimedKind(name, 'application/octet-stream')).toMatchObject({
        ok: false,
        reason: 'not_allowed',
      });
    },
  );

  it.each(['text/html', 'image/svg+xml', 'application/javascript', 'TEXT/HTML; charset=utf-8'])(
    'rejects active declared type %s even with an allowed extension',
    (mime) => {
      expect(claimedKind('notes.txt', mime)).toMatchObject({ ok: false, reason: 'not_allowed' });
    },
  );

  it('maps extensions case-insensitively and falls back to the declared type', () => {
    expect(claimedKind('IMG.JPEG', 'image/jpeg')).toEqual({ ok: true, kind: 'jpg' });
    expect(claimedKind('notes.markdown', '')).toEqual({ ok: true, kind: 'md' });
    expect(claimedKind('noext', 'image/png')).toEqual({ ok: true, kind: 'png' });
    expect(claimedKind('noext', 'application/octet-stream')).toEqual({ ok: true, kind: null });
  });
});

describe('decideKind', () => {
  const none = text('');
  it('accepts a sniffed type matching the claim', () => {
    expect(decideKind('png', 'png', none)).toEqual({ ok: true, kind: 'png' });
    expect(decideKind(null, 'pdf', none)).toEqual({ ok: true, kind: 'pdf' });
    expect(decideKind('docx', 'docx', none)).toEqual({ ok: true, kind: 'docx' });
  });

  it('rejects spoofed extensions (claim ≠ sniffed bytes)', () => {
    expect(decideKind('pdf', 'png', none)).toMatchObject({ ok: false, reason: 'mismatch' });
    expect(decideKind('docx', 'zip', none)).toMatchObject({ ok: false, reason: 'mismatch' });
    expect(decideKind('txt', 'png', none)).toMatchObject({ ok: false, reason: 'mismatch' });
  });

  it('rejects recognized but non-allowlisted types (executables, archives, …)', () => {
    for (const ext of ['exe', 'elf', 'gz', 'rar', 'xml', 'svg', 'mach-o'])
      expect(decideKind('txt', ext, none)).toMatchObject({ ok: false, reason: 'not_allowed' });
  });

  it('binary claims without magic bytes are mismatches', () => {
    expect(decideKind('png', undefined, text('just text'))).toMatchObject({
      ok: false,
      reason: 'mismatch',
    });
  });

  it('falls back to text detection for text formats', () => {
    expect(decideKind('csv', undefined, text('a,b\n1,2\n'))).toEqual({ ok: true, kind: 'csv' });
    expect(decideKind(null, undefined, text('hello'))).toEqual({ ok: true, kind: 'txt' });
    expect(decideKind('json', undefined, text('{"a":1}'))).toEqual({ ok: true, kind: 'json' });
    expect(decideKind('json', undefined, text('{"a":'))).toMatchObject({ reason: 'mismatch' });
    expect(decideKind('md', undefined, text('<!DOCTYPE html><p>x'))).toMatchObject({
      reason: 'mismatch',
    });
    expect(
      decideKind(null, undefined, { head: Uint8Array.of(0, 1, 2, 3), complete: true }),
    ).toMatchObject({ ok: false, reason: 'not_allowed' });
  });
});

describe('looksLikeText', () => {
  it('accepts UTF-8 (with BOM) and rejects binary / invalid UTF-8 / markup', () => {
    expect(looksLikeText(text('\uFEFFhéllo\tworld\r\n'), 'txt')).toBe(true);
    expect(looksLikeText({ head: Uint8Array.of(0xff, 0xfe, 0x41), complete: true }, 'txt')).toBe(
      false,
    );
    expect(looksLikeText(text('a\u0000b'), 'txt')).toBe(false);
    expect(looksLikeText(text('  <svg onload=alert(1)>'), 'txt')).toBe(false);
    expect(looksLikeText(text('<script>alert(1)</script>'), 'md')).toBe(false);
    expect(looksLikeText(text('# Title\n\n<b>inline html is fine</b>'), 'md')).toBe(true);
  });

  it('tolerates a multi-byte character cut at the end of a partial head', () => {
    const bytes = new TextEncoder().encode('[{"name":"é"');
    const cut = bytes.subarray(0, bytes.length - 2); // splits the 2-byte "é"
    expect(looksLikeText({ head: cut, complete: false }, 'json')).toBe(true);
    expect(looksLikeText({ head: cut, complete: true }, 'json')).toBe(false);
  });
});

describe('response helpers', () => {
  it('builds RFC 6266/5987 Content-Disposition with an ASCII fallback', () => {
    expect(contentDisposition('attachment', 'report.pdf')).toBe(
      `attachment; filename="report.pdf"; filename*=UTF-8''report.pdf`,
    );
    expect(contentDisposition('inline', 'Résumé "final" (1).pdf')).toBe(
      `inline; filename="R_sum_ _final_ (1).pdf"; filename*=UTF-8''R%C3%A9sum%C3%A9%20%22final%22%20%281%29.pdf`,
    );
  });

  it('Content-Disposition round-trips any filename and never breaks the header (property)', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', minLength: 1, maxLength: 80 }), (raw) => {
        const name = sanitizeFilename(raw);
        const header = contentDisposition('attachment', name);
        expect(header).toMatch(/^[\x20-\x7E]+$/);
        const m =
          /^attachment; filename="([^"\\]*)"; filename\*=UTF-8''([A-Za-z0-9!#$&+.^_`|~%-]+)$/.exec(
            header,
          );
        expect(m).not.toBeNull();
        expect(decodeURIComponent(m![2]!)).toBe(name);
      }),
      { numRuns: 300 },
    );
  });

  it('only images and PDF may be inline; text is served as UTF-8', () => {
    expect(isInlineAllowed('image/png')).toBe(true);
    expect(isInlineAllowed('application/pdf')).toBe(true);
    expect(isInlineAllowed('text/plain')).toBe(false);
    expect(isInlineAllowed('image/svg+xml')).toBe(false);
    expect(responseContentType('text/csv')).toBe('text/csv; charset=utf-8');
    expect(responseContentType('image/png')).toBe('image/png');
  });

  it('adds the verified extension to extension-less names only', () => {
    expect(withExtension('scan', 'pdf')).toBe('scan.pdf');
    expect(withExtension('scan.pdf', 'pdf')).toBe('scan.pdf');
    expect(extensionOf('archive.TAR.GZ')).toBe('gz');
    expect(extensionOf('.bashrc')).toBe('');
  });

  it('storage keys follow <orgId>/<yyyy>/<mm>/<id> and pass the driver key check', () => {
    const key = storageKeyFor(
      '0190a2b4-0000-7000-8000-000000000001',
      new Date('2026-03-05T10:00:00Z'),
      '0190a2b4-0000-7000-8000-0000000000ff',
    );
    expect(key).toBe(
      '0190a2b4-0000-7000-8000-000000000001/2026/03/0190a2b4-0000-7000-8000-0000000000ff',
    );
    expect(() => assertSafeKey(key)).not.toThrow();
  });
});
