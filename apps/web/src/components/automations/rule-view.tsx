'use client';

import type { Automation } from '@/lib/api/automations';
import { useI18n } from '@/lib/i18n/provider';
import { describeAction, describeCondition, describeRule, triggerLabel } from './describe';
import { useLookups } from './use-rule-data';

/** Read-only presentation of a rule (members, and rules of archived teams). */
export function RuleView({ automation }: { automation: Automation }) {
  const { t, locale } = useI18n();
  const lookups = useLookups(automation.teamId);
  const { rule } = automation;
  return (
    <div className="flex flex-col gap-5">
      <section
        aria-labelledby="rule-summary-heading"
        className="rounded-lg border border-border bg-surface-2 p-3"
      >
        <h2
          id="rule-summary-heading"
          className="text-xs font-semibold uppercase tracking-wide text-fg-muted"
        >
          {t('automations.summary.heading')}
        </h2>
        <p className="mt-1 text-sm" data-testid="rule-summary">
          {describeRule(rule, lookups, t, locale)}
        </p>
      </section>
      {automation.description ? (
        <p className="whitespace-pre-wrap text-sm text-fg-muted">{automation.description}</p>
      ) : null}
      <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-[8rem_1fr]">
        <dt className="font-semibold">{t('automations.builder.when')}</dt>
        <dd>{triggerLabel(rule.trigger, t)}</dd>
        <dt className="font-semibold">
          {t('automations.builder.if')}
          {rule.conditions.length > 1 ? (
            <span className="block text-xs font-normal text-fg-muted">
              {rule.match === 'any'
                ? t('automations.builder.matchAny')
                : t('automations.builder.matchAll')}
            </span>
          ) : null}
        </dt>
        <dd>
          {rule.conditions.length ? (
            <ol className="flex list-decimal flex-col gap-1 pl-5">
              {rule.conditions.map((c, i) => (
                <li key={i}>{describeCondition(c, rule.trigger, lookups, t, locale)}</li>
              ))}
            </ol>
          ) : (
            <span className="text-fg-muted">{t('automations.builder.ifHint')}</span>
          )}
        </dd>
        <dt className="font-semibold">{t('automations.builder.then')}</dt>
        <dd>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            {rule.actions.map((a, i) => (
              <li key={i}>{describeAction(a, lookups, t, locale)}</li>
            ))}
          </ol>
        </dd>
      </dl>
    </div>
  );
}
