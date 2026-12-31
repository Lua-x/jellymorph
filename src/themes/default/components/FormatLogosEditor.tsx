import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FORMATS } from '@/domain/formats';
import type { FormatLogosModel } from '@/settings/model';
import { Button } from './Button';
import { distributionText } from './distribution';
import { FormatLogo } from './FormatLabels';
import styles from './FormatLogosEditor.module.css';
import { Icon } from './icons';

/** The logos an administrator chose for the format labels: add some, remove one. */
export function FormatLogosEditor({ model }: { model: FormatLogosModel }) {
  const { t } = useTranslation('settings');
  const fileRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const { logos, rejected, distribution } = model;
  const saving = distribution.state === 'saving';

  return (
    <div className={styles.editor}>
      <ul className={styles.logos}>
        {FORMATS.map((format) => {
          const logo = logos[format];
          return (
            logo && (
              <li key={format} className={styles.entry}>
                <FormatLogo name={format} logo={logo} />
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={t('formatLogos.remove', { format })}
                  disabled={saving}
                  onClick={() => {
                    // The entry disappears with its button.
                    chooseRef.current?.focus();
                    model.remove(format);
                  }}
                >
                  <Icon name="close" />
                </button>
              </li>
            )
          );
        })}
      </ul>
      <div className={styles.actions}>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".svg,.png,.webp"
          hidden
          onChange={(event) => {
            model.add([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
        <Button
          ref={chooseRef}
          variant="secondary"
          icon={<Icon name="upload" />}
          aria-disabled={saving}
          onClick={() => {
            if (!saving) fileRef.current?.click();
          }}
        >
          {t('formatLogos.choose')}
        </Button>
        <p className={styles.status} role="status">
          {distributionText(t, distribution)}
        </p>
      </div>
      {rejected.length > 0 && (
        <p className={styles.rejected} role="alert">
          {t('formatLogos.rejected', {
            files: rejected.join(', '),
            formats: FORMATS.join(', '),
          })}
        </p>
      )}
    </div>
  );
}
