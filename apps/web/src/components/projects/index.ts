/**
 * Public surface of the projects UI (routes under app/[orgSlug]/projects). Data hooks live in
 * `@/lib/api/projects`.
 */
export { ProjectsPage } from './list/projects-page';
export { CreateProjectDialog } from './list/create-project-dialog';
export { ProjectShell, useCurrentProject, PROJECT_TABS } from './project-shell';
export { ProjectOverview } from './overview/project-overview';
export { ProjectRoadmap } from './roadmap/project-roadmap';
export { ProjectIssues } from './project-issues';
export { ProjectCalendar } from './project-calendar';
export { ProjectActivity } from './project-activity';
export { ProjectDocuments } from './project-documents';
export { ProjectAnalyticsView } from './analytics/project-analytics';
export { ProjectUpdates } from './updates/project-updates';
export { UpdateCommentsSlot } from './update-comments-slot';
export { HealthBadge, ProjectStatusBadge, ProjectIcon, ProgressBar } from './project-badges';
