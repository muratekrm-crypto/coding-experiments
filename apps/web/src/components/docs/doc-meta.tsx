'use client';

import type { Cover, SpaceDto } from '@nexus/shared/schemas';
import type { OrgDto } from '@nexus/shared/schemas';
import { FileText, Table2 } from 'lucide-react';
import { cn } from '@/lib/cn';

/*
 * Page icons, covers and the client-side mirror of the space write rules. The rules
 * only decide which controls to show; the API enforces the same policy.
 */

type OrgRole = OrgDto['viewerRole'];

/** Mirrors canWriteInSpace in the shared policy (create/edit pages in the space). */
export function canWriteInSpace(orgRole: OrgRole, space: SpaceDto | undefined): boolean {
  if (!space || space.archivedAt || orgRole === 'VIEWER') return false;
  if (space.viewerRole === 'VIEWER') return false;
  if (orgRole === 'GUEST') return space.viewerRole === 'ADMIN' || space.viewerRole === 'EDITOR';
  return true;
}

/** Org admins and space admins may rename, re-scope or archive a space. */
export function canManageSpace(orgRole: OrgRole, space: SpaceDto): boolean {
  if (orgRole === 'OWNER' || orgRole === 'ADMIN') return true;
  return orgRole !== 'VIEWER' && space.viewerRole === 'ADMIN';
}

export function canCreateSpace(orgRole: OrgRole): boolean {
  return orgRole === 'OWNER' || orgRole === 'ADMIN' || orgRole === 'MEMBER';
}

export const COVER_GRADIENTS = {
  aurora: 'linear-gradient(120deg, #4f46e5 0%, #0ea5e9 50%, #10b981 100%)',
  sunset: 'linear-gradient(120deg, #f97316 0%, #ec4899 55%, #8b5cf6 100%)',
  ocean: 'linear-gradient(120deg, #0c4a6e 0%, #0369a1 45%, #22d3ee 100%)',
  forest: 'linear-gradient(120deg, #14532d 0%, #15803d 50%, #a3e635 100%)',
  dusk: 'linear-gradient(120deg, #1e1b4b 0%, #6d28d9 55%, #f472b6 100%)',
  mono: 'linear-gradient(120deg, #27272a 0%, #52525b 50%, #a1a1aa 100%)',
} as const;
export type CoverGradient = keyof typeof COVER_GRADIENTS;

export function coverStyle(cover: Cover, org: string): React.CSSProperties {
  switch (cover.type) {
    case 'gradient':
      return { backgroundImage: COVER_GRADIENTS[cover.value] };
    case 'color':
      return { backgroundColor: cover.value };
    case 'attachment':
      return {
        backgroundImage: `url("/api/v1/orgs/${encodeURIComponent(org)}/attachments/${cover.attachmentId}/content")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
  }
}

/** Curated emoji for page icons (any single emoji is accepted by the API). */
export const PAGE_EMOJI = (
  '📄 📝 📚 📌 📎 📊 📈 🗂️ 🗃️ 🧭 🎯 🚀 💡 🧪 🛠️ ⚙️ 🔒 🔑 🧩 🗺️ ' +
  '📅 ⏱️ ✅ ❗ 💬 📣 🎨 🖥️ 📱 🌐 🏁 ⭐ 🔥 🌱 🧠 🤝 🏗️ 🐛 📦 🧾'
).split(' ');

/** A page's icon: its emoji, or a type glyph when it has none. */
export function DocIcon({
  icon,
  kind,
  className,
}: {
  icon: string | null;
  kind: 'PAGE' | 'DATABASE';
  className?: string;
}) {
  if (icon && !icon.startsWith('lucide:')) {
    return (
      <span aria-hidden="true" className={cn('inline-flex shrink-0 justify-center', className)}>
        {icon}
      </span>
    );
  }
  const Glyph = kind === 'DATABASE' ? Table2 : FileText;
  return <Glyph aria-hidden="true" className={cn('h-4 w-4 shrink-0 text-subtle', className)} />;
}
