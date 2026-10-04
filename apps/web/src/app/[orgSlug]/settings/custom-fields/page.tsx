'use client';

import { CustomFieldsManager } from '@/components/settings/custom-fields-manager';
import { SettingsHeader, useSettingsTitle } from '@/components/settings/shared';
import { useT } from '@/lib/i18n/provider';

export default function CustomFieldsSettingsPage() {
  const t = useT();
  useSettingsTitle(t('settings.customFields'));
  return (
    <>
      <SettingsHeader
        title={t('settings.customFields')}
        description={t('admin.fields.pageDescription')}
      />
      <CustomFieldsManager />
    </>
  );
}
