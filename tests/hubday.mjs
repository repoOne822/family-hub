// The apps' own day rule (shared/day.js), for the tests.
import fs from "node:fs";
import path from "node:path";
const f = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "shared", "day.js");
const g = {}; new Function("window", fs.readFileSync(f, "utf8"))(g);
export const { fhDay, fhNow, fhHour } = g;
