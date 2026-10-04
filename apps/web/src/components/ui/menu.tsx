'use client';

import { DropdownMenu as M } from 'radix-ui';
import { Check, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export const Menu = M.Root;
export const MenuTrigger = M.Trigger;
export const MenuGroup = M.Group;
export const MenuSub = M.Sub;
export const MenuRadioGroup = M.RadioGroup;

const ITEM =
  'relative flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm text-fg outline-none ' +
  'data-[highlighted]:bg-surface-2 data-[disabled]:pointer-events-none data-[disabled]:opacity-50';

export function MenuContent({
  className,
  align = 'start',
  children,
  ...props
}: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={4}
        className={cn(
          'z-50 min-w-48 max-w-80 rounded-lg border border-border bg-canvas p-1 shadow-pop',
          className,
        )}
        {...props}
      >
        {children}
      </M.Content>
    </M.Portal>
  );
}

export function MenuItem({
  className,
  danger,
  shortcut,
  children,
  ...props
}: React.ComponentProps<typeof M.Item> & { danger?: boolean; shortcut?: string }) {
  return (
    <M.Item className={cn(ITEM, danger && 'text-danger', className)} {...props}>
      {children}
      {shortcut ? <span className="ml-auto pl-4 text-xs text-subtle">{shortcut}</span> : null}
    </M.Item>
  );
}

export function MenuCheckboxItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof M.CheckboxItem>) {
  return (
    <M.CheckboxItem className={cn(ITEM, 'pl-7', className)} {...props}>
      <M.ItemIndicator className="absolute left-2 inline-flex">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      </M.ItemIndicator>
      {children}
    </M.CheckboxItem>
  );
}

export function MenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof M.RadioItem>) {
  return (
    <M.RadioItem className={cn(ITEM, 'pl-7', className)} {...props}>
      <M.ItemIndicator className="absolute left-2 inline-flex">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      </M.ItemIndicator>
      {children}
    </M.RadioItem>
  );
}

export function MenuLabel({ className, ...props }: React.ComponentProps<typeof M.Label>) {
  return (
    <M.Label className={cn('px-2 py-1 text-xs font-medium text-subtle', className)} {...props} />
  );
}

export function MenuSeparator() {
  return <M.Separator className="my-1 h-px bg-border" />;
}

export function MenuSubTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof M.SubTrigger>) {
  return (
    <M.SubTrigger className={cn(ITEM, 'data-[state=open]:bg-surface-2', className)} {...props}>
      {children}
      <ChevronRight className="ml-auto h-3.5 w-3.5" aria-hidden="true" />
    </M.SubTrigger>
  );
}

export function MenuSubContent({ className, ...props }: React.ComponentProps<typeof M.SubContent>) {
  return (
    <M.Portal>
      <M.SubContent
        sideOffset={4}
        className={cn(
          'z-50 min-w-44 rounded-lg border border-border bg-canvas p-1 shadow-pop',
          className,
        )}
        {...props}
      />
    </M.Portal>
  );
}
