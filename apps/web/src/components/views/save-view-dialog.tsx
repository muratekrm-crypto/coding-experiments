'use client';

import {
  filterToSearchParams,
  issueListQuerySchema,
  listQueryToFilter,
  type SavedViewConfig,
} from '@nexus/shared/schemas';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import type { IssueListParams } from '@/lib/api/hooks/issues';
import { useSavedViewActions } from '@/lib/api/hooks/issues';
import { errorMessage } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { useOrgPath } from '@/lib/org-context';
import { Button } from '../ui/button';
import { Switch } from '../ui/controls';
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../ui/dialog';
import { Field, FormError, Input } from '../ui/field';
import type { IssueViewState } from '../issues/use-issue-filters';

/** URL/list parameters → the structured filter stored in a saved view. */
export function paramsToConfig(params: IssueListParams, state: IssueViewState): SavedViewConfig {
  const query = issueListQuerySchema.parse(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)),
  );
  return {
    filter: listQueryToFilter(query),
    sort: state.sort,
    direction: state.dir,
    groupBy: state.groupBy,
    layout: state.layout,
    columns: ['identifier', 'title', 'status', 'priority', 'assignee', 'labels', 'dueDate'],
  };
}

/** Saved view filter → list parameters (the inverse, used to open a view). */
export function configToParams(config: SavedViewConfig): IssueListParams {
  return Object.fromEntries(filterToSearchParams(config.filter).entries());
}

export function SaveViewButton({
  params,
  state,
  teamId,
}: {
  params: IssueListParams;
  state: IssueViewState;
  teamId?: string;
}) {
  const t = useT();
  const router = useRouter();
  const orgPath = useOrgPath();
  const { create } = useSavedViewActions();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          {t('views.save')}
        </Button>
      </DialogTrigger>
      <DialogContent title={t('views.saveTitle')}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            create.mutate(
              {
                name: name.trim(),
                shared,
                teamId: teamId ?? null,
                config: paramsToConfig(params, state),
              },
              {
                onSuccess: (view) => {
                  setOpen(false);
                  toast.success(t('views.saved'));
                  router.push(orgPath(`/views/${view.id}`));
                },
              },
            );
          }}
        >
          <FormError message={create.error ? errorMessage(create.error, t) : null} />
          <Field label={t('views.name')} required>
            {(p) => (
              <Input
                {...p}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                data-autofocus
              />
            )}
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={shared} onCheckedChange={setShared} />
            {t('views.shareWithOrg')}
          </label>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={create.isPending}
              disabled={!name.trim()}
            >
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
