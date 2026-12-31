import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  arrange,
  canHide,
  isPinned,
  LAYOUT_LISTS,
  moveEntry,
  setEntryHidden,
  type Layout,
  type LayoutDefaults,
  type LayoutListId,
} from '@/domain/layout';
import type { LayoutEditorList, LayoutEditorModel, LayoutScope } from '@/settings/model';
import { useUserSettings } from '@/settings/user-settings';
import { useIsAdmin } from './useAdminAccess';
import { useHomeAreas } from './useHome';
import { useChangeDefaults, useLayoutDefaults, useOwnLayout } from './useLayout';
import { useNavEntries } from './useNavModel';

function withList(layout: Layout, list: LayoutListId, value: Layout[LayoutListId] | null): Layout {
  const next: Layout = {};
  for (const id of LAYOUT_LISTS) {
    const kept = id === list ? value : layout[id];
    if (kept) next[id] = kept;
  }
  return next;
}

/**
 * The settings' arrangement editor (phase 14). The own scope changes the user's settings at once
 * (synced like every setting); the default for everybody is a draft that an administrator saves
 * for all users in one go.
 */
export function useLayoutEditor(themeDefaults: LayoutDefaults): LayoutEditorModel {
  const { t } = useTranslation(['settings', 'content']);
  const isAdmin = useIsAdmin();
  const own = useOwnLayout();
  const defaults = useLayoutDefaults();
  const homeAreas = useHomeAreas(themeDefaults);
  const navEntries = useNavEntries();
  const [scope, setScope] = useState<LayoutScope>('own');
  const [draft, setDraft] = useState<Layout | null>(null);
  const { distribution, clear, save } = useChangeDefaults();

  const everybody = defaults.status === 'success' ? defaults.data.layout : {};
  const editing: Layout = scope === 'own' ? own : (draft ?? everybody);

  const libraryNames = new Map(
    homeAreas.latestLibraries.map((library) => [library.id, library.name]),
  );
  const navLabels = new Map(navEntries.map((entry) => [entry.id, entry.label]));

  const label = (list: LayoutListId, id: string): string => {
    switch (list) {
      case 'home':
        if (id.startsWith('latest-'))
          return t('home.sections.latest', {
            ns: 'content',
            library: libraryNames.get(id.slice('latest-'.length)) ?? '',
          });
        if (id === 'hero' || id === 'libraries' || id === 'because')
          return t(`layout.entries.${id}`);
        return t(`home.sections.${id as 'resume'}`, { ns: 'content' });
      case 'nav':
        return navLabels.get(id) ?? id;
      case 'detailActions':
        return t(`layout.actions.${id as 'play'}`);
      case 'facts':
        return t(`layout.facts.${id as 'year'}`);
    }
  };

  const available: Record<LayoutListId, readonly string[]> = {
    home: homeAreas.ids,
    nav: navEntries.map((entry) => entry.id),
    // "Edit" is for administrators only; everybody else never sees it anyway.
    detailActions: themeDefaults.detailActions.filter((id) => id !== 'edit' || isAdmin),
    facts: themeDefaults.facts,
  };

  const change = (list: LayoutListId, value: Layout[LayoutListId] | null) => {
    if (scope === 'own') {
      useUserSettings.getState().update({ layout: withList(own, list, value) });
    } else {
      setDraft(withList(draft ?? everybody, list, value));
      clear();
    }
  };

  const lists: LayoutEditorList[] = LAYOUT_LISTS.map((list) => {
    // What applies in this scope: the own list falls back to the default for everybody.
    const current = scope === 'own' ? (own[list] ?? everybody[list]) : editing[list];
    const off = list === 'home' ? homeAreas.off : [];
    const entries = arrange(available[list], current, off);
    return {
      id: list,
      entries: entries.map((entry) => ({
        ...entry,
        label: label(list, entry.id),
        pinned: isPinned(entry.id),
        required: !canHide(entry.id),
      })),
      customized: editing[list] !== undefined,
      move: (from, to) => {
        change(list, moveEntry(current, entries, from, to));
      },
      setHidden: (id, hidden) => {
        change(list, setEntryHidden(current, id, hidden, off));
      },
      reset: () => {
        change(list, null);
      },
    };
  });

  return {
    scope,
    canEditDefault: isAdmin,
    setScope: (next) => {
      setScope(next === 'everybody' && !isAdmin ? 'own' : next);
    },
    lists,
    draftChanged: draft !== null,
    saveDefault: () => {
      if (!draft) return;
      void save(() => ({ layout: draft })).then((saved) => {
        if (saved) setDraft(null);
      });
    },
    discardDefault: () => {
      setDraft(null);
      clear();
    },
    distribution,
  };
}
