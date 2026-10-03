import { cookies } from 'next/headers';
import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { HomeRedirect } from './home-redirect';

export default async function HomePage() {
  const c = await cookies();
  if (c.has('nx_sess') || c.has('nx_at')) return <HomeRedirect />;
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-surface-hover"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg hover:bg-accent-hover"
          >
            Get started
          </Link>
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
          Plan, write and talk about work — in one place.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-fg-muted">
          NEXUS brings issues, projects, roadmaps, documents, databases and team chat together, with
          real-time collaboration and keyboard-first speed.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/register"
            className="rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
          >
            Create your workspace
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-border px-5 py-2.5 text-sm font-semibold hover:bg-surface-hover"
          >
            Sign in
          </Link>
        </div>
        <ul className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [
              'Issues & boards',
              'Custom workflows, priorities, estimates, sub-issues and drag-and-drop boards.',
            ],
            [
              'Projects & roadmaps',
              'Milestones, dependencies, health updates and timelines across teams.',
            ],
            [
              'Collaborative docs',
              'Real-time editing with nested pages, mentions, tables and version history.',
            ],
            [
              'Databases',
              'Typed properties, filters, sorts and board views for any structured data.',
            ],
            [
              'Team chat',
              'Channels, threads, reactions and mentions next to the work they are about.',
            ],
            ['Automation & API', 'Rules, webhooks, REST and GraphQL APIs with scoped keys.'],
          ].map(([title, body]) => (
            <li key={title} className="rounded-xl border border-border bg-surface p-5">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-fg-muted">{body}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
