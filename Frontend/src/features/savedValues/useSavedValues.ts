import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  rememberValues,
  type SavedValueCategory,
} from '@/features/savedValues/savedValuesSlice';

/** Access to remembered field values (autocomplete memory) + a helper to
 *  auto-save new values on form submit. */
export function useSavedValues() {
  const dispatch = useAppDispatch();
  const state = useAppSelector((s) => s.savedValues);
  const remember = useCallback(
    (category: SavedValueCategory, values: string[]) => {
      const present = values.map((v) => v.trim()).filter(Boolean);
      if (present.length === 0) return;
      dispatch(rememberValues({ category, values: present }));
    },
    [dispatch],
  );
  return { ...state, remember };
}
