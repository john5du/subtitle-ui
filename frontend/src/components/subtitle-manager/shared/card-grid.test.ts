import { expect, test } from "bun:test";
import { cardGridColumnsFromWidth, cardGridPageSize } from "./card-grid";

test("poster walls use the available width after gutters and scrollbar", () => {
  for (const [width, columns] of [[280, 2], [340, 3], [370, 3], [548, 4], [736, 5], [976, 6], [1392, 7]]) {
    expect(cardGridColumnsFromWidth(width)).toBe(columns);
  }
  expect(cardGridColumnsFromWidth(0)).toBe(1);
});

test("pagination fills whole poster rows across compact and desktop breakpoints", () => {
  for (const [width, columns] of [[328, 3], [504, 4], [708, 5], [924, 6], [1304, 7], [1492, 8], [1680, 9], [1868, 10]]) {
    expect(cardGridColumnsFromWidth(width - 1)).toBe(columns - 1);
    expect(cardGridColumnsFromWidth(width)).toBe(columns);
    expect(cardGridPageSize(columns) % columns).toBe(0);
  }
});
