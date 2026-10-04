import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ACTOR_TYPES } from '@nexus/shared';
import { translate, type MessageKey, type TranslateVars } from '@/lib/i18n';
import {
  activityText,
  describeActivity,
  lineSegments,
  type Activity,
  type ActivityLookups,
  type FormatContext,
} from '../format';

const t = (key: MessageKey, vars?: TranslateVars) => translate('en', key, vars);
const tr = (key: MessageKey, vars?: TranslateVars) => translate('tr', key, vars);
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const lookups: ActivityLookups = {
  user: (id) => ({ [uuid(1)]: 'Ada', [uuid(2)]: 'Bo' })[id],
  label: (id) => ({ [uuid(10)]: 'Bug', [uuid(11)]: 'UX' })[id],
  project: (id) => ({ [uuid(20)]: 'Apollo', [uuid(21)]: 'Gemini' })[id],
  milestone: (id) => ({ [uuid(30)]: 'Beta' })[id],
  team: (id) => ({ [uuid(40)]: 'Engineering', [uuid(41)]: 'Design' })[id],
  state: (id) => ({ [uuid(50)]: 'Todo', [uuid(51)]: 'Done' })[id],
  issue: (id) => (id === uuid(60) ? { identifier: 'ENG-7', title: 'Parent' } : undefined),
  customField: (id) =>
    id === uuid(70)
      ? { name: 'Severity', type: 'select', options: [{ id: uuid(71), name: 'High' }] }
      : id === uuid(72)
        ? { name: 'Customer', type: 'text', options: [] }
        : undefined,
  formatDate: (d) => `on ${d}`,
  href: (path) => `/acme${path}`,
};
const ctx: FormatContext = { t, lookups };

function entry(overrides: Partial<Activity> = {}): Activity {
  return {
    id: uuid(900),
    entityType: 'issue',
    entityId: uuid(901),
    entity: { title: 'Issue', identifier: 'ENG-1', path: '/issue/ENG-1' },
    action: 'updated',
    changes: {},
    actorType: 'user',
    actor: { id: uuid(1), name: 'Ada', avatarUrl: null },
    projectId: null,
    teamId: uuid(40),
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const text = (e: Partial<Activity>, c: FormatContext = ctx) => activityText(entry(e), c);
const change = (key: string, from: unknown, to: unknown) => ({ changes: { [key]: { from, to } } });

describe('issue sentences', () => {
  it.each<[string, Partial<Activity>, string]>([
    ['created', { action: 'created' }, 'Ada created the issue'],
    [
      'duplicate',
      { action: 'created', ...change('duplicatedFrom', null, 'ENG-3') },
      'Ada created the issue as a duplicate of ENG-3',
    ],
    [
      'recurring',
      { action: 'created', ...change('recurrenceOf', null, uuid(5)) },
      'Ada created the issue from a recurring schedule',
    ],
    ['archived', { action: 'archived' }, 'Ada archived the issue'],
    ['restored', { action: 'restored' }, 'Ada restored the issue'],
    [
      'deleted',
      { action: 'deleted', ...change('identifier', 'ENG-1', null) },
      'Ada deleted the issue ENG-1',
    ],
    [
      'state names',
      change('state', 'Todo', 'In Progress'),
      'Ada changed the status from Todo to In Progress',
    ],
    [
      'state ids (integrations)',
      change('stateId', uuid(50), uuid(51)),
      'Ada changed the status from Todo to Done',
    ],
    ['unknown state ids', change('stateId', uuid(98), uuid(99)), 'Ada changed the status'],
    [
      'state type',
      change('stateType', 'unstarted', 'started'),
      'Ada changed the status type from Todo to In progress',
    ],
    ['title', change('title', 'Old', 'New'), 'Ada renamed the issue from “Old” to “New”'],
    ['description', change('description', null, null), 'Ada edited the description'],
    ['priority', change('priority', 0, 1), 'Ada changed the priority from No priority to Urgent'],
    ['assigned', change('assignee', null, uuid(2)), 'Ada assigned the issue to Bo'],
    ['unassigned', change('assignee', uuid(2), null), 'Ada unassigned Bo'],
    ['reassigned', change('assignee', uuid(1), uuid(2)), 'Ada reassigned the issue from Ada to Bo'],
    [
      'unknown assignee',
      change('assignee', null, uuid(77)),
      'Ada assigned the issue to an unknown user',
    ],
    [
      'labels',
      change('labels', [uuid(10)], [uuid(11), uuid(12)]),
      'Ada added the labels UX, a label; removed the label Bug',
    ],
    ['project set', change('project', null, uuid(20)), 'Ada added the issue to the project Apollo'],
    [
      'project changed',
      change('project', uuid(20), uuid(21)),
      'Ada moved the issue from the project Apollo to Gemini',
    ],
    [
      'project removed',
      change('project', uuid(20), null),
      'Ada removed the issue from the project Apollo',
    ],
    ['milestone', change('milestone', null, uuid(30)), 'Ada set the milestone to Beta'],
    ['milestone removed', change('milestone', uuid(30), null), 'Ada removed the milestone Beta'],
    ['parent set', change('parent', null, uuid(60)), 'Ada made the issue a sub-issue of ENG-7'],
    ['parent removed', change('parent', uuid(61), null), 'Ada removed the parent issue an issue'],
    [
      'team move',
      {
        changes: {
          team: { from: uuid(40), to: uuid(41) },
          identifier: { from: 'ENG-1', to: 'DES-4' },
        },
      },
      'Ada moved the issue from Engineering to Design (ENG-1 → DES-4)',
    ],
    [
      'identifier alone',
      change('identifier', 'ENG-1', 'ENG-2'),
      'Ada changed the identifier from ENG-1 to ENG-2',
    ],
    ['estimate set', change('estimate', null, 3), 'Ada set the estimate to 3'],
    ['estimate changed', change('estimate', 3, 5), 'Ada changed the estimate from 3 to 5'],
    ['estimate removed', change('estimate', 5, null), 'Ada removed the estimate'],
    ['due date', change('dueDate', null, '2026-02-03'), 'Ada set the due date to on 2026-02-03'],
    [
      'due date changed',
      change('dueDate', '2026-02-03', '2026-02-04'),
      'Ada changed the due date from on 2026-02-03 to on 2026-02-04',
    ],
    ['start date removed', change('startDate', '2026-02-03', null), 'Ada removed the start date'],
    [
      'custom fields',
      change(
        'customFields',
        { [uuid(70)]: null, [uuid(72)]: 'old' },
        { [uuid(70)]: uuid(71), [uuid(72)]: null },
      ),
      'Ada set Severity to High; cleared Customer',
    ],
    [
      'unknown custom field',
      change('customFields', {}, { [uuid(79)]: 4 }),
      'Ada set a custom field to 4',
    ],
    ['recurrence', change('recurrence', null, 'weekly'), 'Ada made the issue repeat weekly'],
    [
      'recurrence removed',
      change('recurrence', 'weekly', null),
      'Ada stopped the issue from repeating',
    ],
    [
      'relation added',
      {
        action: 'relation_added',
        ...change('relations', null, { type: 'blocks', issueId: uuid(60) }),
      },
      'Ada marked the issue as blocking ENG-7',
    ],
    [
      'relation removed',
      {
        action: 'relation_removed',
        ...change('relations', { type: 'duplicated_by', issueId: uuid(60) }, null),
      },
      'Ada removed the relation “duplicated by ENG-7”',
    ],
    [
      'attachment added',
      { action: 'attachment_added', ...change('attachment', null, 'trace.txt') },
      'Ada attached trace.txt',
    ],
    [
      'attachment removed',
      { action: 'attachment_removed', ...change('attachment', 'trace.txt', null) },
      'Ada removed the attachment trace.txt',
    ],
    ['commented', { action: 'commented', ...change('comment', null, uuid(3)) }, 'Ada commented'],
    ['no changes', { action: 'updated' }, 'Ada made changes'],
    [
      'unknown field',
      change('flavor', 'vanilla', 'chocolate'),
      'Ada changed flavor from vanilla to chocolate',
    ],
    ['unknown action', { action: 'teleported_somewhere' }, 'Ada performed “teleported somewhere”'],
  ])('%s', (_name, e, expected) => {
    expect(text(e)).toBe(expected);
  });

  it('GitHub pull requests link out; the actor is GitHub', () => {
    const e = entry({
      action: 'github.pr_merged',
      actorType: 'integration',
      actor: null,
      changes: {
        pullRequest: {
          from: null,
          to: {
            number: 12,
            title: 'Fix login',
            url: 'https://github.com/a/b/pull/12',
            repository: 'a/b',
          },
        },
      },
    });
    expect(activityText(e, ctx)).toBe('GitHub merged the pull request #12 Fix login');
    const d = describeActivity(e, ctx);
    expect(lineSegments(d.lines[0]!, t)).toEqual([
      'merged the pull request ',
      { label: '#12 Fix login', href: 'https://github.com/a/b/pull/12', external: true },
    ]);
    // Unsafe URLs are never linked.
    const evil = entry({
      action: 'github.pr_opened',
      actorType: 'integration',
      changes: {
        pullRequest: { from: null, to: { number: 1, title: 'x', url: 'javascript:alert(1)' } },
      },
    });
    expect(lineSegments(describeActivity(evil, ctx).lines[0]!, t)).toEqual([
      'linked the pull request #1 x',
    ]);
  });

  it('pushed commits are listed with safe links', () => {
    const d = describeActivity(
      entry({
        action: 'github.commits_pushed',
        actorType: 'integration',
        changes: {
          commits: {
            from: null,
            to: {
              repository: 'a/b',
              branch: 'eng-1-fix',
              commits: [
                {
                  sha: 'abcdef1234567890',
                  message: 'Fix ENG-1',
                  url: 'https://github.com/a/b/commit/abc',
                },
                { sha: '1234567', message: 'More', url: 'data:text/html,x' },
                'garbage',
              ],
            },
          },
        },
      }),
      ctx,
    );
    expect(d.actor.name).toBe('GitHub');
    expect(d.commits).toEqual([
      { sha: 'abcdef123456', message: 'Fix ENG-1', href: 'https://github.com/a/b/commit/abc' },
      { sha: '1234567', message: 'More', href: null },
    ]);
    const pushed = entry({
      action: 'github.commits_pushed',
      changes: {
        commits: {
          from: null,
          to: { repository: 'a/b', branch: 'main', commits: [{ sha: 'x1' }, { sha: 'x2' }] },
        },
      },
    });
    expect(activityText(pushed, ctx)).toBe('Ada pushed 2 commits to main in a/b');
  });

  it('issue references link to the issue page', () => {
    const d = describeActivity(entry(change('parent', null, uuid(60))), ctx);
    expect(lineSegments(d.lines[0]!, t)).toEqual([
      'made the issue a sub-issue of ',
      { label: 'ENG-7', href: '/acme/issue/ENG-7' },
    ]);
  });
});

describe('actors', () => {
  it.each<[Activity['actorType'], Activity['actor'], string]>([
    ['user', { id: uuid(1), name: 'Ada', avatarUrl: null }, 'Ada'],
    ['user', null, 'Deleted user'],
    ['automation', null, 'Automation'],
    ['system', null, 'System'],
    ['integration', null, 'Integration'],
    ['api_key', { id: uuid(1), name: 'Ada', avatarUrl: null }, 'Ada (API)'],
    ['api_key', null, 'API'],
  ])('%s', (actorType, actor, name) => {
    expect(describeActivity(entry({ actorType, actor }), ctx).actor.name).toBe(name);
  });
});

describe('project and document sentences', () => {
  const project = (e: Partial<Activity>) =>
    text({
      entityType: 'project',
      entity: { title: 'Apollo', identifier: null, path: '/projects/x' },
      ...e,
    });
  it.each<[Partial<Activity>, string]>([
    [{ action: 'created', ...change('name', null, 'Apollo') }, 'Ada created the project Apollo'],
    [{ action: 'archived' }, 'Ada archived the project'],
    [{ action: 'unarchived' }, 'Ada restored the project'],
    [change('name', 'A', 'B'), 'Ada renamed the project from “A” to “B”'],
    [
      change('status', 'planned', 'started'),
      'Ada changed the project status from Planned to In progress',
    ],
    [change('leadId', null, uuid(2)), 'Ada made Bo the project lead'],
    [change('leadId', uuid(2), null), 'Ada removed Bo as the project lead'],
    [change('targetDate', null, '2026-06-01'), 'Ada set the target date to on 2026-06-01'],
    [change('startDate', '2026-06-01', null), 'Ada removed the start date'],
    [change('health', 'on_track', 'at_risk'), 'Ada changed the health from On track to At risk'],
    [
      { action: 'update_posted', ...change('health', null, 'off_track') },
      'Ada posted a project update; set the health to Off track',
    ],
    [
      { action: 'milestone_created', ...change('name', null, 'Beta') },
      'Ada created the milestone Beta',
    ],
    [
      { action: 'milestone_deleted', ...change('name', 'Beta', null) },
      'Ada deleted the milestone Beta',
    ],
    [{ action: 'team_added', ...change('team', null, 'Design') }, 'Ada added the team Design'],
    [{ action: 'team_removed', ...change('team', 'Design', null) }, 'Ada removed the team Design'],
    [{ action: 'member_added', ...change('member', null, uuid(2)) }, 'Ada added Bo to the project'],
    [
      { action: 'member_removed', ...change('member', uuid(2), null) },
      'Ada removed Bo from the project',
    ],
    [{ action: 'member_left' }, 'Ada left the project'],
    [
      { action: 'dependency_added', ...change('dependsOn', null, 'Gemini') },
      'Ada made the project depend on Gemini',
    ],
    [
      { action: 'dependency_removed', ...change('dependsOn', 'Gemini', null) },
      'Ada removed the dependency on Gemini',
    ],
  ])('%j', (e, expected) => {
    expect(project(e)).toBe(expected);
  });

  it('milestone entries use project sentences', () => {
    expect(
      text({
        entityType: 'milestone',
        action: 'milestone_updated',
        ...change('name', 'Beta', 'GA'),
      }),
    ).toBe('Ada updated the milestone GA');
  });

  it('comments on project updates are described on the project', () => {
    expect(text({ entityType: 'project', action: 'commented' })).toBe(
      'Ada commented on a project update',
    );
    expect(text({ entityType: 'project', action: 'commented' }, { t: tr, lookups })).toBe(
      'Ada bir proje güncellemesine yorum yaptı',
    );
  });

  const page = (e: Partial<Activity>) => text({ entityType: 'document', ...e });
  it.each<[Partial<Activity>, string]>([
    [{ action: 'created', ...change('title', null, 'Notes') }, 'Ada created the page'],
    [{ action: 'created', ...change('duplicatedFrom', null, uuid(4)) }, 'Ada duplicated the page'],
    [{ action: 'renamed', ...change('title', 'A', 'B') }, 'Ada renamed the page from “A” to “B”'],
    [{ action: 'moved', ...change('parentId', null, uuid(4)) }, 'Ada moved the page'],
    [{ action: 'archived' }, 'Ada archived the page'],
    [{ action: 'restored' }, 'Ada restored the page'],
    [{ action: 'version_created' }, 'Ada saved a version'],
    [{ action: 'version_restored', ...change('version', null, 3) }, 'Ada restored version 3'],
    [{ action: 'database.row_created' }, 'Ada performed “database row created”'],
    [
      { action: 'updated', ...change('projectId', null, uuid(20)) },
      'Ada linked the page to the project Apollo',
    ],
    [
      { action: 'updated', ...change('projectId', uuid(20), uuid(21)) },
      'Ada moved the page from the project Apollo to Gemini',
    ],
    [
      { action: 'updated', ...change('projectId', uuid(20), null) },
      'Ada unlinked the page from the project Apollo',
    ],
    [
      { action: 'updated', ...change('projectId', null, uuid(99)) },
      'Ada linked the page to the project a project',
    ],
    [{ action: 'updated', ...change('title', 'A', 'B') }, 'Ada changed title from A to B'],
  ])('%j', (e, expected) => {
    expect(page(e)).toBe(expected);
  });
});

describe('translations', () => {
  it('Turkish sentences use the same structure', () => {
    expect(text(change('assignee', null, uuid(2)), { t: tr, lookups })).toBe(
      'Ada konuyu Bo kişisine atadı',
    );
    expect(text({ action: 'created' }, { t: tr, lookups })).toBe('Ada konuyu oluşturdu');
  });
});

describe('robustness (property)', () => {
  const KNOWN_ACTIONS = [
    'created',
    'updated',
    'archived',
    'restored',
    'deleted',
    'relation_added',
    'relation_removed',
    'attachment_added',
    'attachment_removed',
    'commented',
    'github.pr_opened',
    'github.pr_merged',
    'github.commits_pushed',
    'unarchived',
    'update_posted',
    'milestone_created',
    'milestone_updated',
    'milestone_deleted',
    'team_added',
    'team_removed',
    'member_added',
    'member_removed',
    'member_left',
    'dependency_added',
    'dependency_removed',
    'renamed',
    'moved',
    'version_created',
    'version_restored',
  ];
  const KNOWN_KEYS = [
    'state',
    'stateId',
    'stateType',
    'title',
    'description',
    'priority',
    'assignee',
    'assigneeId',
    'labels',
    'labelIds',
    'project',
    'projectId',
    'milestone',
    'parent',
    'parentId',
    'team',
    'teamId',
    'identifier',
    'estimate',
    'dueDate',
    'startDate',
    'customFields',
    'recurrence',
    'duplicatedFrom',
    'recurrenceOf',
    'relations',
    'attachment',
    'pullRequest',
    'commits',
    'name',
    'status',
    'leadId',
    'targetDate',
    'health',
    'member',
    'dependsOn',
    'version',
    'comment',
  ];
  const BAD = /undefined|\[object Object\]|NaN|\{\w+\}/;
  // Strings that cannot contain the forbidden words themselves.
  const safeString = fc.string({ maxLength: 30 }).filter((s) => !BAD.test(s) && !/[{}]/.test(s));
  const value: fc.Arbitrary<unknown> = fc.letrec((tie) => ({
    v: fc.oneof(
      { depthSize: 'small' },
      safeString,
      fc.integer(),
      fc.double(),
      fc.boolean(),
      fc.constant(null),
      fc.constant(undefined),
      fc.constantFrom(uuid(1), uuid(10), uuid(20), uuid(50), uuid(60), uuid(70), uuid(99)),
      fc.constantFrom('2026-02-03', 'blocks', 'weekly', 'on_track', 'started', 'ENG-4'),
      fc.array(tie('v'), { maxLength: 4 }),
      fc.dictionary(
        fc.constantFrom('type', 'issueId', 'number', 'title', 'url', 'commits', 'sha', uuid(70)),
        tie('v'),
        { maxKeys: 4 },
      ),
    ),
  })).v;
  const changes = fc.dictionary(
    fc.oneof(fc.constantFrom(...KNOWN_KEYS), safeString),
    fc.oneof(fc.record({ from: value, to: value }), value),
    { maxKeys: 5 },
  );

  it('never throws and never renders undefined, [object Object], NaN or raw placeholders', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constantFrom(...KNOWN_ACTIONS), safeString),
        fc.constantFrom('issue', 'project', 'milestone', 'document', 'database', 'team', 'weird'),
        fc.constantFrom(...ACTOR_TYPES),
        fc.option(
          fc.record({ id: fc.constant(uuid(1)), name: safeString, avatarUrl: fc.constant(null) }),
        ),
        changes,
        fc.boolean(),
        fc.constantFrom('en', 'tr'),
        (action, entityType, actorType, actor, ch, withLookups, locale) => {
          const tt = locale === 'tr' ? tr : t;
          const out = activityText(
            entry({
              action,
              entityType,
              actorType,
              actor,
              changes: ch as Activity['changes'],
            }),
            { t: tt, lookups: withLookups ? lookups : undefined },
          );
          expect(out).not.toMatch(BAD);
          expect(out.trim().length).toBeGreaterThan(0);
        },
      ),
      { numRuns: 1500 },
    );
  });
});
