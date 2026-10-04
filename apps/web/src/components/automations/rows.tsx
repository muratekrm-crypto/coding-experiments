'use client';

import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { forwardRef, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { AUTOMATION_COMMENT_MAX, AUTOMATION_MESSAGE_MAX } from '@nexus/shared/automation';
import { useI18n } from '@/lib/i18n/provider';
import { ChipsEditor, OptionSelect, RowField, describedBy } from './controls';
import { actionTypeLabel, fieldLabel, formatValue, opLabel, type Lookups } from './describe';
import {
  conditionOptions,
  labelOptions,
  memberOptions,
  priorityOptions,
  projectOptions,
  stateOptions,
  withCurrent,
  type Option,
  type ReferenceData,
} from './options';
import {
  ASSIGNEE_MODES,
  AUTOMATION_ACTION_TYPES,
  CONDITION_FIELDS,
  NONE,
  actionAvailable,
  actionKey,
  conditionKey,
  fieldAvailable,
  opsFor,
  valueArity,
  withField,
  withOp,
  type ActionDraft,
  type AssigneeMode,
  type AutomationActionType,
  type AutomationTrigger,
  type ConditionDraft,
  type ConditionField,
  type ConditionOp,
} from './rule-model';

/** DOM id of the control that shows the error `key` (`cond:<row>:value` → `<base>-cond-<row>-value`). */
export const domId = (base: string, key: string) => `${base}-${key.replace(/[:.]/g, '-')}`;

export interface RowErrors {
  /** Localized message of the error at `key`, if any. */
  message: (key: string) => string | null;
  /** Index of the wrong value in a multi-value editor. */
  index: (key: string) => number | undefined;
}

// ------------------------------------------------------------------------------ row frame

interface RowFrameProps {
  title: string;
  index: number;
  count: number;
  readOnly?: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
  upId: string;
  downId: string;
  children: ReactNode;
}

/** A numbered row (condition/action) with keyboard-accessible reorder and remove buttons. */
export const RowFrame = forwardRef<HTMLLIElement, RowFrameProps>(function RowFrame(
  { title, index, count, readOnly, onMove, onRemove, upId, downId, children },
  ref,
) {
  const { t } = useI18n();
  return (
    <li
      ref={ref}
      aria-label={title}
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3"
    >
      <div className="flex items-center gap-1">
        <span className="mr-auto text-xs font-semibold uppercase tracking-wide text-fg-muted">
          {title}
        </span>
        {readOnly ? null : (
          <>
            <IconButton
              id={upId}
              size="icon-sm"
              label={t('automations.builder.moveUp', { row: title })}
              icon={<ArrowUp className="h-3.5 w-3.5" />}
              disabled={index === 0}
              onClick={() => onMove(index - 1)}
            />
            <IconButton
              id={downId}
              size="icon-sm"
              label={t('automations.builder.moveDown', { row: title })}
              icon={<ArrowDown className="h-3.5 w-3.5" />}
              disabled={index === count - 1}
              onClick={() => onMove(index + 1)}
            />
            <IconButton
              size="icon-sm"
              label={t('automations.builder.remove', { row: title })}
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={onRemove}
            />
          </>
        )}
      </div>
      {children}
    </li>
  );
});

// --------------------------------------------------------------------------- condition row

export function ConditionRow({
  row,
  index,
  count,
  trigger,
  teamId,
  data,
  lookups,
  base,
  errors,
  onChange,
  onMove,
  onRemove,
}: {
  row: ConditionDraft;
  index: number;
  count: number;
  trigger: AutomationTrigger;
  teamId: string | null;
  data: ReferenceData;
  lookups: Lookups;
  base: string;
  errors: RowErrors;
  onChange: (row: ConditionDraft) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const title = t('automations.builder.condition', { n: index + 1 });
  const fieldKey = conditionKey(row.key, 'field');
  const opKey = conditionKey(row.key, 'op');
  const valueKey = conditionKey(row.key, 'value');
  const ids = {
    field: domId(base, fieldKey),
    op: domId(base, opKey),
    value: domId(base, valueKey),
  };
  const fieldError = errors.message(fieldKey);
  const opError = errors.message(opKey);
  const valueError = errors.message(valueKey);

  const fieldOptions: Array<Option & { disabled?: boolean }> = CONDITION_FIELDS.map((f) => {
    const available = fieldAvailable(f, teamId);
    return {
      value: f,
      label: available
        ? fieldLabel(f, t)
        : `${fieldLabel(f, t)} ${t('automations.builder.stateNeedsTeam')}`,
      disabled: !available && f !== row.field,
    };
  });
  const ops = opsFor(row.field, trigger);
  const opOptions: Array<Option & { disabled?: boolean }> = [
    ...ops.map((op) => ({ value: op, label: opLabel(op, trigger, t) })),
    // Keep an operator that no longer fits the trigger visible (with its error) until changed.
    ...(ops.includes(row.op)
      ? []
      : [{ value: row.op, label: opLabel(row.op, trigger, t), disabled: true }]),
  ];

  const arity = valueArity(row.op);
  const fmt = (v: string) =>
    formatValue(
      row.field,
      v === NONE ? null : row.field === 'priority' ? Number(v) : v,
      lookups,
      t,
    );
  const options = conditionOptions(row.field, data, teamId, t);
  const shown = options ? withCurrent(options, row.values, fmt) : null;

  return (
    <RowFrame
      title={title}
      index={index}
      count={count}
      onMove={onMove}
      onRemove={onRemove}
      upId={domId(base, `cond:${row.key}:up`)}
      downId={domId(base, `cond:${row.key}:down`)}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <RowField
          id={ids.field}
          prefix={title}
          label={t('automations.builder.field')}
          error={fieldError}
        >
          <OptionSelect
            id={ids.field}
            options={fieldOptions}
            value={row.field}
            invalid={!!fieldError}
            aria-describedby={describedBy(ids.field, { error: !!fieldError })}
            onChange={(v) => onChange(withField(row, v as ConditionField, trigger))}
          />
        </RowField>
        <RowField
          id={ids.op}
          prefix={title}
          label={t('automations.builder.operator')}
          error={opError}
        >
          <OptionSelect
            id={ids.op}
            options={opOptions}
            value={row.op}
            invalid={!!opError}
            aria-describedby={describedBy(ids.op, { error: !!opError })}
            onChange={(v) => onChange(withOp(row, v as ConditionOp))}
          />
        </RowField>
        {arity === 'none' ? (
          <p className="self-end pb-2 text-xs text-fg-muted">{t('automations.builder.noValue')}</p>
        ) : arity === 'multi' ? (
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-medium text-fg-muted" aria-hidden="true">
              {t('automations.builder.values')}
            </span>
            <ChipsEditor
              id={ids.value}
              label={`${title} ${t('automations.builder.values')}`}
              values={row.values}
              onChange={(values) => onChange({ ...row, values })}
              options={shown}
              format={fmt}
              inputType={row.field === 'estimate' ? 'number' : 'text'}
              invalid={!!valueError}
              invalidIndex={errors.index(valueKey)}
              describedById={describedBy(ids.value, { error: !!valueError })}
            />
            {valueError ? (
              <p id={`${ids.value}-error`} className="text-xs font-medium text-danger">
                {valueError}
              </p>
            ) : null}
          </div>
        ) : (
          <RowField
            id={ids.value}
            prefix={title}
            label={t('automations.builder.value')}
            error={valueError}
          >
            {shown ? (
              <OptionSelect
                id={ids.value}
                options={shown}
                value={row.values[0] ?? ''}
                placeholder={t('automations.builder.choose')}
                invalid={!!valueError}
                aria-describedby={describedBy(ids.value, { error: !!valueError })}
                onChange={(v) => onChange({ ...row, values: [v] })}
              />
            ) : (
              <Input
                id={ids.value}
                type={row.field === 'estimate' ? 'number' : 'text'}
                min={row.field === 'estimate' ? 0 : undefined}
                step={row.field === 'estimate' ? 'any' : undefined}
                inputMode={row.field === 'estimate' ? 'decimal' : undefined}
                maxLength={row.field === 'title' ? 255 : undefined}
                value={row.values[0] ?? ''}
                aria-invalid={valueError ? true : undefined}
                aria-describedby={describedBy(ids.value, { error: !!valueError })}
                onChange={(e) => onChange({ ...row, values: [e.target.value] })}
              />
            )}
          </RowField>
        )}
      </div>
    </RowFrame>
  );
}

// ------------------------------------------------------------------------------ action row

export function ActionRow({
  row,
  index,
  count,
  teamId,
  data,
  lookups,
  base,
  errors,
  onChange,
  onMove,
  onRemove,
}: {
  row: ActionDraft;
  index: number;
  count: number;
  teamId: string | null;
  data: ReferenceData;
  lookups: Lookups;
  base: string;
  errors: RowErrors;
  onChange: (row: ActionDraft) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const title = t('automations.builder.action', { n: index + 1 });
  const key = (part: string) => actionKey(row.key, part);
  const id = (part: string) => domId(base, key(part));
  const err = (part: string) => errors.message(key(part));
  const aria = (part: string, hint = false) => ({
    'aria-describedby': describedBy(id(part), { error: !!err(part), hint }),
  });

  const typeOptions: Array<Option & { disabled?: boolean }> = AUTOMATION_ACTION_TYPES.map(
    (type) => {
      const available = actionAvailable(type, teamId);
      return {
        value: type,
        label: available
          ? actionTypeLabel(type, t)
          : `${actionTypeLabel(type, t)} ${t('automations.builder.stateNeedsTeam')}`,
        disabled: !available && type !== row.type,
      };
    },
  );
  const memberName = (v: string) => lookups.member(v) ?? t('automations.values.unknownMember');
  const people = memberOptions(data);

  let editor: ReactNode = null;
  switch (row.type) {
    case 'notify_watchers':
    case 'notify_users':
      editor = (
        <>
          {row.type === 'notify_users' ? (
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-fg-muted" aria-hidden="true">
                {t('automations.builder.recipients')}
              </span>
              <ChipsEditor
                id={id('userIds')}
                label={`${title} ${t('automations.builder.recipients')}`}
                values={row.userIds}
                onChange={(userIds) => onChange({ ...row, userIds })}
                options={withCurrent(people, row.userIds, memberName)}
                format={memberName}
                invalid={!!err('userIds')}
                invalidIndex={errors.index(key('userIds'))}
                describedById={describedBy(id('userIds'), { error: !!err('userIds') })}
              />
              {err('userIds') ? (
                <p id={`${id('userIds')}-error`} className="text-xs font-medium text-danger">
                  {err('userIds')}
                </p>
              ) : null}
            </div>
          ) : null}
          <RowField
            id={id('message')}
            prefix={title}
            label={t('automations.builder.message')}
            hint={t('automations.builder.messageHint')}
            error={err('message')}
            className="sm:col-span-2"
          >
            <Input
              id={id('message')}
              value={row.message}
              maxLength={AUTOMATION_MESSAGE_MAX}
              aria-invalid={err('message') ? true : undefined}
              {...aria('message', true)}
              onChange={(e) => onChange({ ...row, message: e.target.value })}
            />
          </RowField>
        </>
      );
      break;
    case 'assign': {
      const modeOptions = ASSIGNEE_MODES.map((m) => ({
        value: m,
        label: t(`automations.assigneeModes.${m}`),
      }));
      editor = (
        <>
          <RowField
            id={row.assigneeMode === 'user' ? id('mode') : id('assignee')}
            prefix={title}
            label={t('automations.builder.assignTo')}
            error={row.assigneeMode === 'user' ? null : err('assignee')}
          >
            <OptionSelect
              id={row.assigneeMode === 'user' ? id('mode') : id('assignee')}
              options={modeOptions}
              value={row.assigneeMode}
              onChange={(v) => onChange({ ...row, assigneeMode: v as AssigneeMode })}
            />
          </RowField>
          {row.assigneeMode === 'user' ? (
            <RowField
              id={id('assignee')}
              prefix={title}
              label={t('automations.builder.person')}
              error={err('assignee')}
              required
            >
              <OptionSelect
                id={id('assignee')}
                options={withCurrent(people, [row.assigneeId], memberName)}
                value={row.assigneeId}
                placeholder={t('automations.builder.choose')}
                invalid={!!err('assignee')}
                {...aria('assignee')}
                onChange={(v) => onChange({ ...row, assigneeId: v })}
              />
            </RowField>
          ) : null}
        </>
      );
      break;
    }
    case 'set_priority':
      editor = (
        <RowField
          id={id('priority')}
          prefix={title}
          label={t('automations.builder.priority')}
          error={err('priority')}
          required
        >
          <OptionSelect
            id={id('priority')}
            options={priorityOptions(t)}
            value={row.priority}
            placeholder={t('automations.builder.choose')}
            invalid={!!err('priority')}
            {...aria('priority')}
            onChange={(v) => onChange({ ...row, priority: v })}
          />
        </RowField>
      );
      break;
    case 'set_state':
      editor = (
        <RowField
          id={id('stateId')}
          prefix={title}
          label={t('automations.builder.state')}
          error={err('stateId')}
          required
        >
          <OptionSelect
            id={id('stateId')}
            options={withCurrent(
              stateOptions(data),
              [row.stateId],
              (v) => lookups.state(v) ?? t('automations.values.unknownState'),
            )}
            value={row.stateId}
            placeholder={t('automations.builder.choose')}
            invalid={!!err('stateId')}
            {...aria('stateId')}
            onChange={(v) => onChange({ ...row, stateId: v })}
          />
        </RowField>
      );
      break;
    case 'add_label':
    case 'remove_label':
      editor = (
        <RowField
          id={id('labelId')}
          prefix={title}
          label={t('automations.builder.label')}
          hint={teamId ? undefined : t('automations.builder.labelsOrgOnly')}
          error={err('labelId')}
          required
        >
          <OptionSelect
            id={id('labelId')}
            options={withCurrent(
              labelOptions(data, teamId, row.type === 'add_label'),
              [row.labelId],
              (v) => lookups.label(v) ?? t('automations.values.unknownLabel'),
            )}
            value={row.labelId}
            placeholder={t('automations.builder.choose')}
            invalid={!!err('labelId')}
            {...aria('labelId', !teamId)}
            onChange={(v) => onChange({ ...row, labelId: v })}
          />
        </RowField>
      );
      break;
    case 'move_to_project':
      editor = (
        <RowField
          id={id('projectId')}
          prefix={title}
          label={t('automations.builder.project')}
          error={err('projectId')}
          required
        >
          <OptionSelect
            id={id('projectId')}
            options={withCurrent(
              [
                { value: NONE, label: t('automations.builder.removeFromProject') },
                ...projectOptions(data),
              ],
              [row.projectId],
              (v) => lookups.project(v) ?? t('automations.values.unknownProject'),
            )}
            value={row.projectId}
            placeholder={t('automations.builder.choose')}
            invalid={!!err('projectId')}
            {...aria('projectId')}
            onChange={(v) => onChange({ ...row, projectId: v })}
          />
        </RowField>
      );
      break;
    case 'add_comment':
      editor = (
        <RowField
          id={id('body')}
          prefix={title}
          label={t('automations.builder.comment')}
          hint={`${t('automations.builder.commentHint')} ${t('automations.builder.characters', { count: row.body.length, max: AUTOMATION_COMMENT_MAX })}`}
          error={err('body')}
          required
          className="sm:col-span-2"
        >
          <Textarea
            id={id('body')}
            value={row.body}
            maxLength={AUTOMATION_COMMENT_MAX}
            rows={3}
            aria-invalid={err('body') ? true : undefined}
            {...aria('body', true)}
            onChange={(e) => onChange({ ...row, body: e.target.value })}
          />
        </RowField>
      );
      break;
  }

  return (
    <RowFrame
      title={title}
      index={index}
      count={count}
      onMove={onMove}
      onRemove={onRemove}
      upId={domId(base, `act:${row.key}:up`)}
      downId={domId(base, `act:${row.key}:down`)}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <RowField
          id={id('type')}
          prefix={title}
          label={t('automations.builder.type')}
          error={err('type')}
        >
          <OptionSelect
            id={id('type')}
            options={typeOptions}
            value={row.type}
            invalid={!!err('type')}
            {...aria('type')}
            onChange={(v) => onChange({ ...row, type: v as AutomationActionType })}
          />
        </RowField>
        {editor}
      </div>
    </RowFrame>
  );
}
