import { useCallback, useEffect, useState } from 'react';
import { executionService, type VentureArchetype } from '@/api/execution.services';

export type ArchetypesStatus = 'idle' | 'loading' | 'ready' | 'error';

const getErrorMessage = (e: unknown): string =>
  e instanceof Error && e.message ? e.message : 'Couldn’t load solution types.';

/**
 * Solution types (Venture Archetypes) from the backend. The service caches the
 * list for the session, so every form and the Execution Hub share one request.
 *
 * With `auto`, the list is fetched on mount; otherwise nothing is requested
 * until `ensureLoaded` is called (when a dropdown is first opened).
 */
export function useVentureArchetypes({ auto = false }: { auto?: boolean } = {}) {
  const [state, setState] = useState<{
    status: ArchetypesStatus;
    list: VentureArchetype[];
    error: string | null;
  }>({
    status: 'idle',
    list: [],
    error: null,
  });

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    executionService.getVentureArchetypes().then(
      (list) => setState({ status: 'ready', list, error: null }),
      (e) => setState({ status: 'error', list: [], error: getErrorMessage(e) })
    );
  }, []);

  useEffect(() => {
    if (!auto || state.status !== 'idle') return;
    let live = true;
    executionService.getVentureArchetypes().then(
      (list) => live && setState({ status: 'ready', list, error: null }),
      (e) => live && setState({ status: 'error', list: [], error: getErrorMessage(e) })
    );
    return () => {
      live = false;
    };
  }, [auto, state.status]);

  /** Fetch on first use; a no-op while loading or once loaded. */
  const ensureLoaded = useCallback(() => {
    if (state.status === 'idle' || state.status === 'error') {
      load();
    }
  }, [load, state.status]);

  /** Display title for an archetype id (falls back to formatted id). */
  const titleOf = useCallback(
    (name: string | null | undefined) =>
      name ? state.list.find((a) => a.name === name)?.title ?? name.replace(/_/g, ' ') : '',
    [state.list]
  );

  return {
    ...state,
    /** True until the list has arrived (idle counts, since `auto` is about to fetch). */
    loading: state.status === 'loading' || (auto && state.status === 'idle'),
    ensureLoaded,
    retry: load,
    titleOf,
  };
}
