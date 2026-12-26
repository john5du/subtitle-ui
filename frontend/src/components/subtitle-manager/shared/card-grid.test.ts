import { expect, test } from "bun:test";
import { cardGridColumnsFromWidth, cardGridPageSize } from "./card-grid";

test("phone poster walls fit two columns even after padding and scrollbar", () => {
  for (const width of [280, 296, 351, 364, 551]) {
    expect(cardGridColumnsFromWidth(width)).toBe(2);
  }
  expect(cardGridColumnsFromWidth(0)).toBe(1);
});

test("pagination fills whole poster rows across grid breakpoints", () => {
  for (const columns of [3, 4, 5, 7, 9, 10]) {
    const width = columns * 176 + (columns - 1) * 12;
    expect(cardGridColumnsFromWidth(width - 1)).toBe(columns - 1);
    expect(cardGridColumnsFromWidth(width)).toBe(columns);
    expect(cardGridPageSize(columns) % columns).toBe(0);
  }
});
