'use client';

import {
  ArrowLeft,
  ArrowRight,
  Columns3,
  Pencil,
  Plus,
  Settings2,
  Table2,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { TabsList, TabsTrigger } from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';
import type { DatabaseView } from './model';

/**
 * View tabs (WAI-ARIA tabs; render inside the parent's `Tabs` root, which also renders the
 * active view's `TabsContent`) with add / rename / reorder / delete for editors.
 */
export function ViewTabs({
  views,
  activeId,
  canEdit,
  onCreate,
  onRename,
  onDelete,
  onReorder,
}: {
  views: DatabaseView[];
  activeId: string;
  canEdit: boolean;
  onCreate: (type: 'table' | 'board') => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onReorder: (ids: string[]) => void;
}) {
  const t = useT();
  const [renaming, setRenaming] = useState<DatabaseView | null>(null);
  const [deleting, setDeleting] = useState<DatabaseView | null>(null);
  const index = views.findIndex((v) => v.id === activeId);
  const active = views[index];
  const move = (delta: -1 | 1) => {
    const ids = views.map((v) => v.id);
    const j = index + delta;
    if (index < 0 || j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j]!, ids[index]!];
    onReorder(ids);
  };

  return (
    <div className="flex min-w-0 items-center gap-1 border-b border-border">
      <div className="min-w-0">
        <TabsList label={t('docs.db.views')} className="border-b-0">
          {views.map((v) => (
            <TabsTrigger key={v.id} value={v.id}>
              <span className="inline-flex items-center gap-1.5">
                {v.type === 'board' ? (
                  <Columns3 aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                  <Table2 aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                {v.name}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {canEdit ? (
        <>
          <Menu modal={false}>
            <MenuTrigger asChild>
              <IconButton
                label={t('docs.db.addView')}
                size="icon-sm"
                icon={<Plus className="h-4 w-4" />}
              />
            </MenuTrigger>
            <MenuContent>
              <MenuItem icon={<Table2 className="h-4 w-4" />} onSelect={() => onCreate('table')}>
                {t('docs.db.tableView')}
              </MenuItem>
              <MenuItem icon={<Columns3 className="h-4 w-4" />} onSelect={() => onCreate('board')}>
                {t('docs.db.boardView')}
              </MenuItem>
            </MenuContent>
          </Menu>
          {active ? (
            <Menu modal={false}>
              <MenuTrigger asChild>
                <IconButton
                  label={t('docs.db.viewOptions', { name: active.name })}
                  size="icon-sm"
                  icon={<Settings2 className="h-4 w-4" />}
                />
              </MenuTrigger>
              <MenuContent>
                <MenuItem
                  icon={<Pencil className="h-4 w-4" />}
                  onSelect={() => setRenaming(active)}
                >
                  {t('docs.db.renameView')}
                </MenuItem>
                <MenuItem
                  icon={<ArrowLeft className="h-4 w-4" />}
                  disabled={index <= 0}
                  onSelect={() => move(-1)}
                >
                  {t('docs.db.moveLeft')}
                </MenuItem>
                <MenuItem
                  icon={<ArrowRight className="h-4 w-4" />}
                  disabled={index >= views.length - 1}
                  onSelect={() => move(1)}
                >
                  {t('docs.db.moveRight')}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  destructive
                  disabled={views.length <= 1}
                  icon={<Trash2 className="h-4 w-4" />}
                  onSelect={() => setDeleting(active)}
                >
                  {t('docs.db.deleteView')}
                </MenuItem>
              </MenuContent>
            </Menu>
          ) : null}
        </>
      ) : null}
      {renaming ? (
        <RenameDialog
          view={renaming}
          onClose={() => setRenaming(null)}
          onSave={(name) => {
            onRename(renaming.id, name);
            setRenaming(null);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => {
          if (!o) setDeleting(null);
        }}
        title={t('docs.db.deleteViewTitle', { name: deleting?.name ?? '' })}
        body={t('docs.db.deleteViewBody')}
        confirmLabel={t('docs.db.deleteView')}
        onConfirm={() => {
          if (deleting) onDelete(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function RenameDialog({
  view,
  onClose,
  onSave,
}: {
  view: DatabaseView;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState(view.name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onSave(name.trim());
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('docs.db.renameView')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t('docs.db.viewName')} required>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
