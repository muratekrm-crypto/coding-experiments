'use client';

import { LabelsManager } from '@/components/settings/labels-manager';
import { SettingsHeader, useSettingsTitle } from '@/components/settings/shared';
import { useT } from '@/lib/i18n/provider';

export default function LabelsSettingsPage() {
  const t = useT();
  useSettingsTitle(t('settings.labels'));
  return (
    <>
      <SettingsHeader
        title={t('settings.labels')}
        description={t('admin.labels.pageDescription')}
      />
      <LabelsManager />
    </>
  );
}
