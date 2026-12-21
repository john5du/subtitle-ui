/** Local draft input that publishes to parent after debounce; syncs when parent query changes. */
export function createDebouncedDraftQuery(getQuery: () => string, onQueryChange: (value: string) => void, delayMs = 350) {
  let draftQuery = $state(getQuery());
  let lastPublished = getQuery();
  let previousQuery = getQuery();

  $effect.pre(() => {
    const query = getQuery();
    if (query !== previousQuery) {
      previousQuery = query;
      draftQuery = query;
      lastPublished = query;
    }
  });

  $effect(() => {
    const value = draftQuery;
    if (value === lastPublished) return;
    const timer = window.setTimeout(() => {
      lastPublished = value;
      onQueryChange(value);
    }, delayMs);
    return () => window.clearTimeout(timer);
  });

  return {
    get value() {
      return draftQuery;
    },
    setValue(value: string) {
      draftQuery = value;
    }
  };
}
