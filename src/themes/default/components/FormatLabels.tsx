import { Fragment, type CSSProperties } from 'react';
import type { FormatLogo as Logo } from '@/domain/formats';
import { useFormatLogos } from '@/hooks/useFormatLogos';
import styles from './FormatLabels.module.css';

/** A logo in the color of the text around it: only the shape of the picture counts. */
export function FormatLogo({ name, logo }: { name: string; logo: Logo }) {
  return (
    <span
      role="img"
      aria-label={name}
      className={styles.logo}
      style={
        { '--format-logo': `url("${logo.src}")`, '--format-ratio': logo.ratio } as CSSProperties
      }
    />
  );
}

/**
 * What a file offers ("4K", "Dolby Vision", "Dolby Atmos" …), one label each. Where the
 * administrator chose a logo, it takes the place of the text and of the box around it.
 */
export function FormatLabels({
  formats,
  className,
  separator,
}: {
  formats: readonly string[];
  /** The theme's box around the text; a logo keeps its color. */
  className?: string;
  /** Text between the labels, for themes that write them as one line. */
  separator?: string;
}) {
  const logos = useFormatLogos();
  return formats.map((format, index) => {
    const logo = logos[format];
    return (
      <Fragment key={format}>
        {index > 0 && separator}
        <span className={logo && className ? `${className} ${styles.unboxed}` : className}>
          {logo ? <FormatLogo name={format} logo={logo} /> : format}
        </span>
      </Fragment>
    );
  });
}
