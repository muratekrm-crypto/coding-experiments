'use client';

import { NOTIFICATION_TYPES, type NotificationType } from '@nexus/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useReducer, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';
import { Checkbox, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { useI18n, useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import {
  columnState,
  diffSettings,
  EMAIL_MODES,
  emailEnabled,
  matrixReducer,
  type Channel,
  type NotificationSettings,
} from '../lib/notification-matrix';
import { adminKeys, useNotificationSettings } from '../queries';
import {
  errorMessage,
  nativeSelectClass,
  ScrollRegion,
  SettingsHeader,
  useSettingsTitle,
  useUserTimeZone,
} from '../shared';

export function NotificationSettingsPage() {
  const t = useT();
  useSettingsTitle(t('settings.notifications'));
  const settings = useNotificationSettings();
  return (
    <>
      <SettingsHeader
        title={t('settings.notifications')}
        description={t('admin.notifications.pageDescription')}
      />
      {settings.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : settings.isError || !settings.data ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(settings.error, t)}
        </p>
      ) : (
        <NotificationSettingsForm key={JSON.stringify(settings.data)} initial={settings.data} />
      )}
    </>
  );
}

const CHANNELS: Channel[] = ['inApp', 'email'];

/** Hour label in the user's locale ("09:00" / "9 AM"). */
function useHourLabel() {
  const { locale } = useI18n();
  return (hour: number) =>
    new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2000, 0, 1, hour)),
    );
}

export function NotificationSettingsForm({ initial }: { initial: NotificationSettings }) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const timeZone = useUserTimeZone();
  const hourLabel = useHourLabel();
  const modeName = useId();
  const [state, dispatch] = useReducer(matrixReducer, initial);
  const changes = diffSettings(initial, state);
  const save = useMutation({
    mutationFn: () =>
      http.put<{ data: NotificationSettings }>(
        orgPath(orgId, 'notifications', 'settings'),
        changes ?? {},
      ),
    onSuccess: (res) => {
      queryClient.setQueryData(adminKeys.notificationSettings(orgId), res.data);
      toast.success(t('settings.saved'));
    },
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (changes) save.mutate();
  };
  const typeLabel = (type: NotificationType) => t(`admin.notifications.types.${typeKey(type)}`);
  const channelLabel = (c: Channel) => t(`admin.notifications.channels.${c}`);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <FormError message={save.error ? errorMessage(save.error, t) : null} />
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base font-semibold">
            {t('admin.notifications.emailDelivery')}
          </legend>
          {EMAIL_MODES.map((mode) => (
            <label key={mode} className="flex items-start gap-3 text-sm">
              <input
                type="radio"
                name={modeName}
                value={mode}
                checked={state.emailMode === mode}
                onChange={() => dispatch({ type: 'emailMode', value: mode })}
                className="mt-1 accent-[var(--accent)]"
              />
              <span>
                <span className="font-medium">{t(`admin.notifications.modes.${mode}`)}</span>
                <span className="block text-xs text-fg-muted">
                  {t(`admin.notifications.modeDescriptions.${mode}`)}
                </span>
              </span>
            </label>
          ))}
          {state.emailMode === 'daily' ? (
            <Field
              label={t('admin.notifications.digestHour')}
              description={t('admin.notifications.digestHourHint', { timeZone })}
              className="mt-2 max-w-xs"
            >
              <select
                className={nativeSelectClass}
                value={state.digestHour}
                onChange={(e) => dispatch({ type: 'digestHour', value: Number(e.target.value) })}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
        </fieldset>
      </div>

      <section className="flex flex-col gap-2" aria-labelledby="notif-matrix-title">
        <h2 id="notif-matrix-title" className="text-base font-semibold">
          {t('admin.notifications.matrixTitle')}
        </h2>
        <p className="text-sm text-fg-muted">{t('admin.notifications.matrixDescription')}</p>
        <ScrollRegion label={t('admin.notifications.matrixTitle')}>
          <table className="w-full min-w-[320px] text-sm">
            <caption className="sr-only">{t('admin.notifications.matrixTitle')}</caption>
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-medium">
                  {t('admin.notifications.type')}
                </th>
                {CHANNELS.map((c) => {
                  const col = columnState(state, c);
                  return (
                    <th key={c} scope="col" className="w-28 px-3 py-2 text-center font-medium">
                      <span className="flex flex-col items-center gap-1">
                        {channelLabel(c)}
                        <Checkbox
                          checked={col}
                          disabled={c === 'email' && state.emailMode === 'off'}
                          onCheckedChange={(on) =>
                            dispatch({ type: 'column', channel: c, value: on })
                          }
                          label={t('admin.notifications.toggleColumn', {
                            channel: channelLabel(c),
                          })}
                        />
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {NOTIFICATION_TYPES.map((type) => {
                const channels = state.types[type] ?? { inApp: true, email: true };
                const emailOn = emailEnabled(state, type);
                return (
                  <tr key={type}>
                    <th scope="row" className="px-3 py-2 text-left font-normal">
                      <span className="font-medium">{typeLabel(type)}</span>
                      <span className="block text-xs text-fg-muted">
                        {t(`admin.notifications.typeDescriptions.${typeKey(type)}`)}
                      </span>
                    </th>
                    {CHANNELS.map((c) => (
                      <td key={c} className="px-3 py-2 text-center">
                        <span className="inline-flex">
                          <Checkbox
                            checked={c === 'email' ? channels.email && emailOn : channels[c]}
                            disabled={c === 'email' && !emailOn}
                            onCheckedChange={(on) =>
                              dispatch({
                                type: 'toggle',
                                notification: type,
                                channel: c,
                                value: on,
                              })
                            }
                            label={t('admin.notifications.cellLabel', {
                              type: typeLabel(type),
                              channel: channelLabel(c),
                            })}
                          />
                        </span>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollRegion>
        {state.emailMode === 'off' ? (
          <p className="text-xs text-fg-muted">{t('admin.notifications.emailOffHint')}</p>
        ) : null}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" loading={save.isPending} disabled={!changes}>
          {t('common.save')}
        </Button>
        {changes ? (
          <Button variant="ghost" onClick={() => dispatch({ type: 'reset', value: initial })}>
            {t('admin.notifications.discard')}
          </Button>
        ) : null}
        <span className="text-xs text-fg-muted" aria-live="polite">
          {changes ? t('admin.notifications.unsaved') : ''}
        </span>
      </div>
    </form>
  );
}

function typeKey(type: NotificationType) {
  const map = {
    assignment: 'assignment',
    mention: 'mention',
    comment: 'comment',
    project_update: 'projectUpdate',
    invite: 'invite',
    status_change: 'statusChange',
    dependency_change: 'dependencyChange',
    thread_reply: 'threadReply',
    automation: 'automation',
  } as const satisfies Record<NotificationType, string>;
  return map[type];
}
