import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Highlight, decodeEntities, highlightToText, parseHighlight } from '../highlight';

afterEach(cleanup);

function html(node: HTMLElement): string {
  return node.innerHTML;
}

describe('parseHighlight', () => {
  it('splits text and <mark> segments', () => {
    expect(parseHighlight('Fix <mark>login</mark> page')).toEqual([
      { text: 'Fix ', mark: false },
      { text: 'login', mark: true },
      { text: ' page', mark: false },
    ]);
  });

  it('decodes the server entities exactly once', () => {
    expect(parseHighlight('a &lt;b&gt; &amp; &quot;c&quot; &#39;d&#39;')).toEqual([
      { text: 'a <b> & "c" \'d\'', mark: false },
    ]);
    // Double-escaped input stays escaped text (no second decoding pass).
    expect(parseHighlight('&amp;lt;script&amp;gt;')).toEqual([
      { text: '&lt;script&gt;', mark: false },
    ]);
  });

  it('treats escaped mark tags as literal text', () => {
    expect(parseHighlight('&lt;mark&gt;x&lt;/mark&gt;')).toEqual([
      { text: '<mark>x</mark>', mark: false },
    ]);
  });

  it('collapses nested marks and ignores stray closing tags', () => {
    expect(parseHighlight('<mark><mark>a</mark></mark>b</mark>')).toEqual([
      { text: 'a', mark: true },
      { text: 'b', mark: false },
    ]);
  });

  it('closes an unclosed mark at the end', () => {
    expect(parseHighlight('x <mark>open')).toEqual([
      { text: 'x ', mark: false },
      { text: 'open', mark: true },
    ]);
  });

  it.each([
    '<img src=x onerror=alert(1)>',
    '<script>alert(1)</script>',
    '<mark onclick="x">a</mark>',
    '<MARK>a</MARK>',
    '<mark >a</mark>',
    'a < b',
    'a > b',
    '<svg/onload=alert(1)>',
    '<a href="javascript:alert(1)">x</a>',
  ])('rejects anything but bare <mark> tags: %s', (input) => {
    expect(parseHighlight(input)).toBeNull();
  });

  it('handles empty input', () => {
    expect(parseHighlight('')).toEqual([]);
  });
});

describe('decodeEntities / highlightToText', () => {
  it('leaves unknown entities untouched', () => {
    expect(decodeEntities('&nbsp;&copy;&#x3C;')).toBe('&nbsp;&copy;&#x3C;');
  });

  it('strips tags for the plain-text fallback', () => {
    expect(highlightToText('<img src=x onerror=alert(1)>hi &amp; <b>bye</b>')).toBe('hi & bye');
  });
});

describe('<Highlight>', () => {
  it('renders marks as <mark> elements and the rest as text', () => {
    const { container } = render(<Highlight html={'Fix <mark>login</mark> &amp; more'} />);
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0]!.textContent).toBe('login');
    expect(container.textContent).toBe('Fix login & more');
  });

  it.each([
    ['<img src=x onerror="window.__xss=1">', 'img'],
    ['<script>window.__xss=1</script>', 'script'],
    ['<mark><img src=x onerror="window.__xss=1"></mark>', 'img'],
    ['<iframe src="javascript:alert(1)"></iframe>', 'iframe'],
    ['<svg><script>alert(1)</script></svg>', 'svg'],
  ])('never creates elements from %s', (payload, tag) => {
    const { container } = render(<Highlight html={payload} />);
    expect(container.querySelector(tag)).toBeNull();
    expect(container.querySelector('mark')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });

  it('renders entity-encoded payloads as visible text, not markup', () => {
    const { container } = render(
      // A JS string (JSX attribute strings would decode the entities before the component).
      <Highlight html={'&lt;img src=x onerror=alert(1)&gt; <mark>hit</mark>'} />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('<img src=x onerror=alert(1)> hit');
    expect(html(container)).toContain('&lt;img');
  });

  it('uses the plain-text fallback when the fragment is not trusted', () => {
    const { container } = render(<Highlight html="<b>bold</b>" fallback="Plain title" />);
    expect(container.textContent).toBe('Plain title');
    expect(container.querySelector('b')).toBeNull();
  });

  it('renders the fallback when html is missing', () => {
    const { container } = render(<Highlight html={null} fallback="Title" />);
    expect(container.textContent).toBe('Title');
  });
});
