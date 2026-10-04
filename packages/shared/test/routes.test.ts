import { describe, expect, it } from 'vitest';
import { orgRoutes, orgUrl } from '../src/utils/routes';

describe('orgRoutes', () => {
  it('builds org-relative paths', () => {
    expect(orgRoutes.issue('ENG-42')).toBe('/issue/ENG-42');
    expect(orgRoutes.issue('ENG-42', { commentId: 'c1' })).toBe('/issue/ENG-42#comment-c1');
    expect(orgRoutes.team('ENG')).toBe('/team/ENG');
    expect(orgRoutes.team('ENG', 'board')).toBe('/team/ENG/board');
    expect(orgRoutes.project('p1')).toBe('/projects/p1');
    expect(orgRoutes.project('p1', 'updates', 'update-u1')).toBe('/projects/p1/updates#update-u1');
    expect(orgRoutes.doc('d1', { commentId: 'c2' })).toBe('/docs/d1#comment-c2');
    expect(orgRoutes.channel('c1')).toBe('/chat/c1');
    expect(orgRoutes.channel('c1', { messageId: 'm1', threadId: 't1' })).toBe(
      '/chat/c1?thread=t1&message=m1',
    );
    expect(orgRoutes.settings('members')).toBe('/settings/members');
    expect(orgRoutes.search('a b')).toBe('/search?q=a%20b');
  });

  it('encodes path segments so ids cannot inject path or query parts', () => {
    expect(orgRoutes.doc('../x?y')).toBe('/docs/..%2Fx%3Fy');
    expect(orgRoutes.issue('A/B#C')).toBe('/issue/A%2FB%23C');
  });

  it('prefixes the org slug and optional absolute app url', () => {
    expect(orgUrl('acme', '/issue/ENG-1')).toBe('/acme/issue/ENG-1');
    expect(orgUrl('acme', 'inbox')).toBe('/acme/inbox');
    expect(orgUrl('acme', '/inbox', 'https://app.example/')).toBe('https://app.example/acme/inbox');
  });
});
