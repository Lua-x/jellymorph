import { useTranslation } from 'react-i18next';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { usePicker } from '@/hooks/usePicker';
import { ThemeSlot } from '@/themes/ThemeSlot';

export function PickerRoute() {
  const { t } = useTranslation('content');
  useDocumentTitle(t('picker.title'));
  return <ThemeSlot name="PickerPage" props={{ picker: usePicker() }} />;
}
