import { cardGridColumnsFromWidth } from "./card-grid";

const RESIZE_DEBOUNCE_MS = 150;

/** Track poster-grid column count from a bound measuring element. Call during component init. */
export function createCardGridColumns(
  getMeasureEl: () => HTMLElement | null,
  enabled: () => boolean,
  onColumnsChange?: (columns: number) => void
) {
  let columns = $state(0);
  let lastColumns = 0;

  $effect(() => {
    if (!enabled()) {
      lastColumns = 0;
      columns = 0;
      return;
    }

    const el = getMeasureEl();
    if (!el || typeof ResizeObserver === "undefined") {
      return;
    }

    let timer: number | undefined;

    const publish = (width: number) => {
      const next = cardGridColumnsFromWidth(width);
      if (next === lastColumns) return;
      lastColumns = next;
      columns = next;
      onColumnsChange?.(next);
    };

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? el.clientWidth;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => publish(width), RESIZE_DEBOUNCE_MS);
    });

    observer.observe(el);
    publish(el.clientWidth);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  });

  return {
    get columns() {
      return columns;
    }
  };
}
