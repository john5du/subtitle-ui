const DESKTOP_CARD_MIN_WIDTH = 176;
const PHONE_GRID_GAP = 8;
const CARD_GRID_GAP = 12;
// Render the same measured column count that drives server pagination.
export const CARD_GRID_CLASS = "grid grid-cols-[repeat(var(--poster-columns),minmax(0,1fr))] gap-x-2 gap-y-3 sm:gap-x-3 lg:gap-y-5";
const CARD_PAGE_SIZE_TARGET = 30;
const CARD_PAGE_SIZE_MAX = 200;

export function cardGridColumnsFromWidth(width: number): number {
  if (!Number.isFinite(width) || width <= 0) {
    return 1;
  }
  // Gradually increase poster width from 104px on phones to 176px on desktop.
  if (width < 3 * 104 + 2 * PHONE_GRID_GAP) return 2;
  if (width < 4 * 120 + 3 * PHONE_GRID_GAP) return 3;
  if (width < 5 * 132 + 4 * CARD_GRID_GAP) return 4;
  if (width < 6 * 144 + 5 * CARD_GRID_GAP) return 5;
  return Math.max(6, Math.floor((width + CARD_GRID_GAP) / (DESKTOP_CARD_MIN_WIDTH + CARD_GRID_GAP)));
}

export function cardGridPageSize(
  columns: number,
  target = CARD_PAGE_SIZE_TARGET,
  max = CARD_PAGE_SIZE_MAX
): number {
  const cols = Math.max(1, Math.floor(columns));
  let size = Math.max(cols, Math.round(target / cols) * cols);
  if (size > max) {
    size = Math.floor(max / cols) * cols;
  }
  return Math.max(cols, size);
}
