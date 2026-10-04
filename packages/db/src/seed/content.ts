import type { Random } from './random.js';

/* Realistic-looking content for seeded workspaces. Everything is fictional. */

export const FIRST_NAMES = [
  'Ada',
  'Alan',
  'Grace',
  'Linus',
  'Margaret',
  'Dennis',
  'Barbara',
  'Ken',
  'Radia',
  'Tim',
  'Ayşe',
  'Mehmet',
  'Elif',
  'Can',
  'Zeynep',
  'Emre',
  'Selin',
  'Burak',
  'Deniz',
  'Ece',
  'Sofia',
  'Mateo',
  'Yuki',
  'Hiro',
  'Priya',
  'Arjun',
  'Amara',
  'Kwame',
  'Lena',
  'Jonas',
  'Chloé',
  'Lucas',
  'Isabella',
  'Noah',
  'Fatima',
  'Omar',
  'Mei',
  'Wei',
  'Olga',
  'Ivan',
  'Sara',
  'Liam',
  'Nora',
  'Erik',
  'Freya',
  'Mila',
  'Diego',
  'Lucía',
  'Kofi',
  'Zara',
  'Hana',
  'Jae',
  'Anika',
  'Ravi',
  'Ingrid',
  'Tomás',
  'Leila',
  'Yusuf',
  'Ana',
  'Pedro',
];

export const LAST_NAMES = [
  'Lovelace',
  'Turing',
  'Hopper',
  'Torvalds',
  'Hamilton',
  'Ritchie',
  'Liskov',
  'Thompson',
  'Perlman',
  'Berners-Lee',
  'Yılmaz',
  'Kaya',
  'Demir',
  'Şahin',
  'Çelik',
  'Yıldız',
  'Öztürk',
  'Aydın',
  'Arslan',
  'Doğan',
  'García',
  'Rossi',
  'Tanaka',
  'Suzuki',
  'Patel',
  'Sharma',
  'Okafor',
  'Mensah',
  'Müller',
  'Schmidt',
  'Dubois',
  'Martin',
  'Silva',
  'Santos',
  'Haddad',
  'Nasser',
  'Chen',
  'Wang',
  'Ivanova',
  'Petrov',
  'Johansson',
  'Larsen',
  'Novak',
  'Kowalski',
  'Moreau',
  'Costa',
  'Kim',
  'Park',
  'Nguyen',
  'Singh',
];

export const ORG_NAMES = [
  'Acme',
  'Globex',
  'Initech',
  'Umbrella Labs',
  'Stark Industries',
  'Wayne Tech',
  'Hooli',
  'Pied Piper',
  'Vandelay',
  'Soylent',
  'Tyrell',
  'Cyberdyne',
  'Massive Dynamic',
  'Aperture',
  'Black Mesa',
  'Oscorp',
  'Wonka',
  'Gringotts',
  'Monarch',
  'Nakatomi',
  'Dunder Mifflin',
  'Prestige Worldwide',
  'Bluth Co',
  'Sterling Cooper',
  'Duff',
  'Krusty Krab',
  'Los Pollos',
  'Gekko & Co',
  'Virtucon',
  'Weyland',
];

export const TEAM_DEFS: readonly { name: string; key: string; color: string; icon: string }[] = [
  { name: 'Engineering', key: 'ENG', color: '#5e6ad2', icon: '🛠️' },
  { name: 'Design', key: 'DES', color: '#f2994a', icon: '🎨' },
  { name: 'Product', key: 'PRD', color: '#26b5ce', icon: '🧭' },
  { name: 'Platform', key: 'PLT', color: '#4cb782', icon: '🧱' },
  { name: 'Mobile', key: 'MOB', color: '#eb5757', icon: '📱' },
  { name: 'Data', key: 'DAT', color: '#9b51e0', icon: '📊' },
  { name: 'Support', key: 'SUP', color: '#f2c94c', icon: '🛟' },
  { name: 'Marketing', key: 'MKT', color: '#bb87fc', icon: '📣' },
  { name: 'Security', key: 'SEC', color: '#2f80ed', icon: '🔐' },
  { name: 'Growth', key: 'GRO', color: '#27ae60', icon: '🌱' },
];

export const LABEL_DEFS: readonly { name: string; color: string }[] = [
  { name: 'Bug', color: '#eb5757' },
  { name: 'Feature', color: '#bb87fc' },
  { name: 'Improvement', color: '#4ea7fc' },
  { name: 'Tech debt', color: '#95a2b3' },
  { name: 'Performance', color: '#f2994a' },
  { name: 'Security', color: '#e5484d' },
  { name: 'Accessibility', color: '#26b5ce' },
  { name: 'Documentation', color: '#4cb782' },
  { name: 'Customer request', color: '#f2c94c' },
  { name: 'Regression', color: '#d4483f' },
];

const COMPONENTS = [
  'login form',
  'billing page',
  'search results',
  'notification center',
  'onboarding flow',
  'settings screen',
  'API gateway',
  'webhook dispatcher',
  'export job',
  'dashboard charts',
  'file uploader',
  'mobile navigation',
  'invite flow',
  'Kanban board',
  'calendar view',
  'rich text editor',
  'command palette',
  'audit log',
  'password reset',
  'session handling',
  'permissions check',
  'CSV import',
  'email digest',
  'dark mode',
  'keyboard shortcuts',
  'activity feed',
  'project roadmap',
  'label picker',
  'GraphQL endpoint',
  'rate limiter',
];

const PROBLEMS = [
  'crashes on Safari',
  'is slow with large datasets',
  'shows stale data after refresh',
  'ignores timezone',
  'leaks memory on unmount',
  'returns 500 for empty input',
  'breaks with long names',
  'loses focus on update',
  'flickers when scrolling',
  'double-submits on slow networks',
  'fails with Unicode input',
  'times out under load',
  'renders incorrectly in RTL',
  'is not keyboard accessible',
  'misses translations',
  'drops events on reconnect',
];

const FEATURES = [
  'Add bulk actions to',
  'Support filtering in',
  'Add keyboard navigation to',
  'Allow exporting from',
  'Improve empty state of',
  'Add audit entries for',
  'Cache results of',
  'Add dark mode support to',
  'Localize',
  'Paginate',
  'Add retry logic to',
  'Instrument',
  'Simplify',
  'Redesign',
  'Document',
];

export function issueTitle(rng: Random): string {
  const component = rng.pick(COMPONENTS);
  return rng.chance(0.55)
    ? `${component.charAt(0).toUpperCase()}${component.slice(1)} ${rng.pick(PROBLEMS)}`
    : `${rng.pick(FEATURES)} ${component}`;
}

const PROJECT_ADJ = [
  'Q3',
  'Q4',
  'Next-gen',
  'Unified',
  'Self-serve',
  'Realtime',
  'Enterprise',
  'Mobile',
  'Global',
  'Fast',
];
const PROJECT_NOUN = [
  'Onboarding',
  'Billing',
  'Search',
  'Notifications',
  'Permissions',
  'Analytics',
  'Integrations',
  'Editor',
  'Design System',
  'API v2',
  'Reliability',
  'Data Platform',
  'Localization',
  'Checkout',
  'SSO',
  'Workflows',
];

export function projectName(rng: Random, index: number): string {
  return `${rng.pick(PROJECT_ADJ)} ${rng.pick(PROJECT_NOUN)}${index > 12 ? ` ${index}` : ''}`;
}

const SENTENCES = [
  'I can reproduce this consistently on the staging environment.',
  'Looks like this started after the last deploy.',
  'We should add a regression test before closing this.',
  'Customers on the enterprise plan reported this twice this week.',
  'The root cause is a race between the cache refresh and the write.',
  'I pushed a fix to a branch — could someone review it?',
  'Let us pair on this tomorrow morning.',
  'This depends on the API change landing first.',
  'Moving this to the next cycle, we are out of capacity.',
  'Great catch! I will update the docs as well.',
  'Can we get design input before implementing this?',
  'Metrics look healthy after the rollout.',
  'The query plan shows a sequential scan on a large table.',
  'Accessibility audit flagged missing labels here.',
  'Confirmed fixed in production.',
  'Bunu yarın tekrar kontrol edelim.',
  'Harika iş, teşekkürler!',
  'Müşteri geri bildirimi olumlu.',
];

export function sentence(rng: Random): string {
  return rng.pick(SENTENCES);
}

export function paragraph(rng: Random, sentences = 3): string {
  return Array.from({ length: sentences }, () => sentence(rng)).join(' ');
}

const CHAT_LINES = [
  'Good morning everyone 👋',
  'Standup in 5 minutes',
  'Who can review my PR?',
  'Deploy is done ✅',
  'Lunch?',
  'Heads up: staging is down for maintenance',
  'Nice work on the release!',
  'Any blockers today?',
  'I will be offline this afternoon',
  'The customer call went well',
  'Can someone check the alerts?',
  'Pushing the hotfix now',
  'Retro notes are in the doc',
  'Thanks for the quick turnaround 🙏',
  'Merhaba! Bugünkü toplantı kaçta?',
  'Kahve molası ☕',
  'Tests are green again',
  'New design mocks are up',
  'Let us move this discussion to a thread',
  'Interesting article on Postgres indexing',
  '+1',
  'Sounds good',
  'I filed an issue for that',
  'Who owns the billing service?',
  'Rolling back, error rate spiked',
];

export function chatLine(rng: Random): string {
  return rng.pick(CHAT_LINES);
}

export const CHANNEL_NAMES = [
  'general',
  'random',
  'announcements',
  'engineering',
  'design',
  'incidents',
  'releases',
  'support',
  'watercooler',
  'product-feedback',
];

export type RichNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};

const text = (t: string, marks?: RichNode['marks']): RichNode =>
  marks ? { type: 'text', text: t, marks } : { type: 'text', text: t };
const para = (...content: RichNode[]): RichNode => ({ type: 'paragraph', content });

export function richParagraphs(rng: Random, count: number): RichNode {
  return {
    type: 'doc',
    content: Array.from({ length: count }, () => para(text(paragraph(rng, rng.int(1, 3))))),
  };
}

export function issueDescription(rng: Random): RichNode {
  const nodes: RichNode[] = [para(text(paragraph(rng, rng.int(1, 3))))];
  if (rng.chance(0.4)) {
    nodes.push({ type: 'heading', attrs: { level: 3 }, content: [text('Steps to reproduce')] });
    nodes.push({
      type: 'orderedList',
      attrs: { start: 1 },
      content: ['Open the page', 'Perform the action', 'Observe the error'].map((s) => ({
        type: 'listItem',
        content: [para(text(s))],
      })),
    });
  }
  if (rng.chance(0.25)) {
    nodes.push({
      type: 'taskList',
      content: ['Investigate', 'Write fix', 'Add tests'].map((s, i) => ({
        type: 'taskItem',
        attrs: { checked: i === 0 },
        content: [para(text(s))],
      })),
    });
  }
  if (rng.chance(0.15)) {
    nodes.push({
      type: 'codeBlock',
      attrs: { language: 'ts' },
      content: [text('const result = await client.issues.list({ team: "ENG" });')],
    });
  }
  return { type: 'doc', content: nodes };
}

export interface DocTemplate {
  title: string;
  icon: string;
  build: (rng: Random) => RichNode;
}

export const DOC_TEMPLATES: readonly DocTemplate[] = [
  {
    title: 'Engineering Handbook',
    icon: '📘',
    build: (rng) => ({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [text('Engineering Handbook')] },
        para(
          text('How we build software at this company. '),
          text('Read this first.', [{ type: 'bold' }]),
        ),
        { type: 'heading', attrs: { level: 2 }, content: [text('Principles')] },
        {
          type: 'bulletList',
          content: [
            'Ship small, ship often',
            'Own your services end to end',
            'Measure before optimizing',
          ].map((s) => ({ type: 'listItem', content: [para(text(s))] })),
        },
        { type: 'heading', attrs: { level: 2 }, content: [text('Code review')] },
        para(text(paragraph(rng, 2))),
        {
          type: 'blockquote',
          content: [para(text('Reviews are about the code, never the person.'))],
        },
      ],
    }),
  },
  {
    title: 'Onboarding Checklist',
    icon: '✅',
    build: () => ({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [text('Onboarding Checklist')] },
        {
          type: 'taskList',
          content: [
            'Set up your laptop',
            'Join the team channels',
            'Read the handbook',
            'Ship your first change',
            'Schedule 1:1s',
          ].map((s, i) => ({
            type: 'taskItem',
            attrs: { checked: i < 2 },
            content: [para(text(s))],
          })),
        },
      ],
    }),
  },
  {
    title: 'Incident Runbook',
    icon: '🚨',
    build: (rng) => ({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [text('Incident Runbook')] },
        { type: 'heading', attrs: { level: 2 }, content: [text('Severity levels')] },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: ['Level', 'Meaning', 'Response'].map((h) => ({
                type: 'tableHeader',
                content: [para(text(h))],
              })),
            },
            ...[
              ['SEV1', 'Full outage', '15 min'],
              ['SEV2', 'Degraded', '1 hour'],
              ['SEV3', 'Minor', 'Next business day'],
            ].map((row) => ({
              type: 'tableRow',
              content: row.map((c) => ({ type: 'tableCell', content: [para(text(c))] })),
            })),
          ],
        },
        { type: 'heading', attrs: { level: 2 }, content: [text('First steps')] },
        {
          type: 'orderedList',
          attrs: { start: 1 },
          content: [
            'Acknowledge the page',
            'Open an incident channel',
            'Assign an incident commander',
          ].map((s) => ({ type: 'listItem', content: [para(text(s))] })),
        },
        para(text(paragraph(rng, 2))),
      ],
    }),
  },
  {
    title: 'Product Roadmap',
    icon: '🗺️',
    build: (rng) => ({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [text('Product Roadmap')] },
        ...(richParagraphs(rng, 3).content ?? []),
      ],
    }),
  },
  {
    title: 'Meeting Notes',
    icon: '📝',
    build: (rng) => ({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [text('Attendees')] },
        para(text(paragraph(rng, 1))),
        { type: 'heading', attrs: { level: 2 }, content: [text('Decisions')] },
        {
          type: 'bulletList',
          content: [para(text(sentence(rng))), para(text(sentence(rng)))].map((p) => ({
            type: 'listItem',
            content: [p],
          })),
        },
      ],
    }),
  },
  {
    title: 'API Guidelines',
    icon: '🔌',
    build: () => ({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [text('API Guidelines')] },
        para(
          text('Use '),
          text('cursor pagination', [{ type: 'code' }]),
          text(' for every list endpoint.'),
        ),
        {
          type: 'codeBlock',
          attrs: { language: 'http' },
          content: [text('GET /api/v1/orgs/{orgId}/issues?limit=50&cursor=...')],
        },
      ],
    }),
  },
];

export function plainTextOf(node: RichNode): string {
  const out: string[] = [];
  const walk = (n: RichNode) => {
    if (n.text) out.push(n.text);
    n.content?.forEach(walk);
    if (['paragraph', 'heading', 'listItem', 'taskItem', 'codeBlock', 'tableRow'].includes(n.type))
      out.push('\n');
  };
  walk(node);
  return out
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
