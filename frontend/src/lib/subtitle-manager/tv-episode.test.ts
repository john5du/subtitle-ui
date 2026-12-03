import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { parseSeasonEpisode } from "./tv-episode";

test("parses the shared season and episode fixtures", () => {
  const fixture = new URL("../../../../testdata/season-episodes.json", import.meta.url);
  const rows = JSON.parse(readFileSync(fixture, "utf8")) as {
    input: string;
    defaultSeason: number;
    want: ReturnType<typeof parseSeasonEpisode>;
  }[];
  for (const row of rows) {
    expect(parseSeasonEpisode(row.input, row.defaultSeason), row.input).toEqual(row.want);
  }
});
