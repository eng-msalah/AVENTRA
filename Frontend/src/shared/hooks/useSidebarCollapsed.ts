import { useCallback, useEffect, useState } from 'react';
import { loadSidebarCollapsed, saveSidebarCollapsed } from '@/shared/utils/storage';

/** Desktop sidebar collapse state, persisted across reloads. */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(loadSidebarCollapsed);

  useEffect(() => {
    saveSidebarCollapsed(collapsed);
  }, [collapsed]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => !current);
  }, []);

  return { collapsed, toggleCollapsed };
}
