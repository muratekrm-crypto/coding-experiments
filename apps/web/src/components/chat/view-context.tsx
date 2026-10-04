'use client';

import { createContext, useContext } from 'react';
import type { UserSummary } from '@nexus/shared/contracts';
import type { Channel } from './logic/channels';
import type { ChatMessage } from './logic/messages';

export interface MessagePermissions {
  /** Post, reply and react (member of a writable channel, not a viewer). */
  canPost: boolean;
  /** Delete other people's messages (channel / org admins). */
  canModerate: boolean;
  /** Pin / unpin. */
  canPin: boolean;
}

export interface MessageActions {
  react: (m: ChatMessage, emoji: string, on: boolean) => void;
  reply: (m: ChatMessage) => void;
  startEdit: (m: ChatMessage) => void;
  cancelEdit: () => void;
  saveEdit: (m: ChatMessage, body: string) => void;
  requestDelete: (m: ChatMessage) => void;
  togglePin: (m: ChatMessage) => void;
  copyLink: (m: ChatMessage) => void;
  retry: (m: ChatMessage) => void;
  discard: (m: ChatMessage) => void;
}

/** Everything a message row needs from its conversation, shared via context (no prop drilling). */
export interface ChatViewValue {
  orgId: string;
  orgSlug: string;
  me: UserSummary;
  channel: Channel;
  resolveName: (userId: string) => string | null;
  permissions: MessagePermissions;
  actions: MessageActions;
  /** Message currently in inline edit mode. */
  editingId: string | null;
  /** Deep-linked message to highlight. */
  highlightId: string | null;
}

const ChatViewContext = createContext<ChatViewValue | null>(null);

export const ChatViewProvider = ChatViewContext.Provider;

export function useChatView(): ChatViewValue {
  const ctx = useContext(ChatViewContext);
  if (!ctx) throw new Error('useChatView must be used inside ChatViewProvider');
  return ctx;
}
