import type {
  IssueGroupBy,
  IssueSummary,
  LabelDto,
  MemberDto,
  ProjectDto,
} from '@nexus/shared/schemas';
import type { MessageKey } from '@/lib/i18n';
import { PRIORITY_KEYS } from './atoms';

/*
 * Grouping for list and board layouts. Pure functions (unit-tested): an issue with
 * several labels appears in each label group, like other trackers do.
 */

export interface IssueGroup {
  key: string;
  label: string;
  /** Translation key when the label is a fixed term ("No project"). */
  labelKey?: MessageKey;
  color?: string;
  stateType?: IssueSummary['state']['type'];
  priority?: number;
  issues: IssueSummary[];
}

const STATE_TYPE_ORDER: Record<IssueSummary['state']['type'], number> = {
  STARTED: 0,
  UNSTARTED: 1,
  BACKLOG: 2,
  COMPLETED: 3,
  CANCELED: 4,
};
const PRIORITY_ORDER = [1, 2, 3, 4, 0];

export function groupIssues(
  issues: readonly IssueSummary[],
  groupBy: IssueGroupBy,
  lookups: {
    members: Map<string, MemberDto>;
    projects: Map<string, ProjectDto>;
    labels: Map<string, LabelDto>;
  },
): IssueGroup[] {
  if (groupBy === 'none') return [{ key: 'all', label: '', issues: [...issues] }];
  const groups = new Map<string, IssueGroup>();
  const add = (
    key: string,
    init: () => Omit<IssueGroup, 'issues' | 'key'>,
    issue: IssueSummary,
  ) => {
    let g = groups.get(key);
    if (!g) {
      g = { key, ...init(), issues: [] };
      groups.set(key, g);
    }
    g.issues.push(issue);
  };
  for (const issue of issues) {
    switch (groupBy) {
      case 'state':
        add(
          issue.state.id,
          () => ({
            label: issue.state.name,
            color: issue.state.color,
            stateType: issue.state.type,
          }),
          issue,
        );
        break;
      case 'assignee':
        if (issue.assignee)
          add(issue.assignee.id, () => ({ label: issue.assignee?.name ?? '' }), issue);
        else add('none', () => ({ label: '', labelKey: 'issues.unassigned' }), issue);
        break;
      case 'priority':
        add(
          String(issue.priority),
          () => ({
            label: '',
            labelKey: PRIORITY_KEYS[issue.priority] ?? 'priority.none',
            priority: issue.priority,
          }),
          issue,
        );
        break;
      case 'project': {
        const project = issue.projectId ? lookups.projects.get(issue.projectId) : undefined;
        if (issue.projectId) {
          add(
            issue.projectId,
            () => ({ label: project?.name ?? '…', ...(project ? { color: project.color } : {}) }),
            issue,
          );
        } else add('none', () => ({ label: '', labelKey: 'issues.noProject' }), issue);
        break;
      }
      case 'label':
        if (issue.labels.length === 0)
          add('none', () => ({ label: '', labelKey: 'issues.noLabel' }), issue);
        for (const l of issue.labels) add(l.id, () => ({ label: l.name, color: l.color }), issue);
        break;
    }
  }
  const list = [...groups.values()];
  const noneLast = (a: IssueGroup, b: IssueGroup) =>
    a.key === 'none' ? 1 : b.key === 'none' ? -1 : 0;
  switch (groupBy) {
    case 'state':
      return list.sort(
        (a, b) =>
          STATE_TYPE_ORDER[a.stateType ?? 'BACKLOG'] - STATE_TYPE_ORDER[b.stateType ?? 'BACKLOG'] ||
          a.label.localeCompare(b.label),
      );
    case 'priority':
      return list.sort(
        (a, b) => PRIORITY_ORDER.indexOf(a.priority ?? 0) - PRIORITY_ORDER.indexOf(b.priority ?? 0),
      );
    default:
      return list.sort((a, b) => noneLast(a, b) || a.label.localeCompare(b.label));
  }
}
