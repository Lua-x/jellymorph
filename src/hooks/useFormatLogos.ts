import { useState } from 'react';
import { formatOfFile, type FormatLogo, type FormatLogos } from '@/domain/formats';
import { fileAsBase64 } from '@/lib/files';
import type { FormatLogosModel } from '@/settings/model';
import { useIsAdmin } from './useAdminAccess';
import { useChangeDefaults, useLayoutDefaults } from './useLayout';

/*
 * Logos in place of the format labels (phase 22). Jellymorph ships none, because the names are
 * trademarks: an administrator chooses files, and they reach every user the way the default
 * arrangement does.
 */

const NONE: FormatLogos = {};

/** The logos by label; labels without one stay text. */
export function useFormatLogos(): FormatLogos {
  const defaults = useLayoutDefaults();
  return defaults.status === 'success' ? defaults.data.logos : NONE;
}

/** Every user loads all logos when the app starts, so a single one has to stay small. */
const MAX_BYTES = 64 * 1024;

/** By ending: Windows does not report a type for every one of them. */
const TYPES: Partial<Record<string, string>> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  webp: 'image/webp',
};

/** Rejects when the file is too large or no picture. Scripts in an SVG never run in an image. */
async function readLogo(file: File): Promise<FormatLogo> {
  const type = TYPES[file.name.toLowerCase().split('.').pop() ?? ''];
  if (!type || file.size > MAX_BYTES) throw new Error('Not a small picture');
  const image = new Image();
  image.src = `data:${type};base64,${await fileAsBase64(file)}`;
  await image.decode();
  const ratio = image.naturalWidth / image.naturalHeight;
  // Some browsers report no size for an SVG without width and height.
  if (!(ratio > 0)) throw new Error('A picture without a size');
  return { src: image.src, ratio };
}

/** Choosing and removing logos for everybody; null for everyone but administrators. */
export function useFormatLogosEditor(): FormatLogosModel | null {
  const isAdmin = useIsAdmin();
  const logos = useFormatLogos();
  const { distribution, clear, save } = useChangeDefaults();
  const [rejected, setRejected] = useState<readonly string[]>([]);
  if (!isAdmin) return null;

  const add = async (files: readonly File[]) => {
    clear();
    const added: Record<string, FormatLogo> = {};
    const refused: string[] = [];
    for (const file of files) {
      const format = formatOfFile(file.name);
      const logo = format ? await readLogo(file).catch(() => null) : null;
      if (format && logo) added[format] = logo;
      else refused.push(file.name);
    }
    setRejected(refused);
    if (Object.keys(added).length > 0)
      await save((current) => ({ logos: { ...current.logos, ...added } }));
  };

  return {
    logos,
    rejected,
    distribution,
    add: (files) => {
      void add(files);
    },
    remove: (format) => {
      setRejected([]);
      void save((current) => ({ logos: { ...current.logos, [format]: undefined } }));
    },
  };
}
