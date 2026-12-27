import { cardGridColumnsFromWidth } from "./card-grid";

const RESIZE_DEBOUNCE_MS = 150;

/** Track poster-grid column count from a bound measuring element. Call during component init. */
export function createCardGridColumns(
  getMeasureEl: () => HTMLElement | null,
  enabled: () => boolean,
  onColumnsChange?: (columns: number) => void
) {
  let columns = $state(2);
  let lastColumns = 0;

  $effect(() => {
    if (!enabled()) {
      return;
    }

    const el = getMeasureEl();
    if (!el) {
      return;
    }

    let timer: number | undefined;

    const publish = (width: number) => {
      if (!Number.isFinite(width) || width <= 0) return;
      const next = cardGridColumnsFromWidth(width);
      if (next === lastColumns) return;
      lastColumns = next;
      columns = next;
      onColumnsChange?.(next);
    };

    publish(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? el.clientWidth;
      window.clearTimeout(timer);
      if (!Number.isFinite(width) || width <= 0) return;
      timer = window.setTimeout(() => publish(width), RESIZE_DEBOUNCE_MS);
    });

    observer.observe(el);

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
