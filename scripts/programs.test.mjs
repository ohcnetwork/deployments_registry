import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const programConfig = new URL("../public/programs.json", import.meta.url);
const mapUtils = new URL("../lib/map-utils.ts", import.meta.url);

test("a JSON-only addition provides a filter key, label and marker color", async (t) => {
  const fixture = await mkdtemp(join(tmpdir(), "registry-programs-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  await mkdir(join(fixture, "public"));
  await mkdir(join(fixture, "lib"));

  const programs = JSON.parse(await readFile(programConfig, "utf8"));
  programs["example-program"] = { label: "Example Program", color: "#123456" };
  await writeFile(join(fixture, "public/programs.json"), JSON.stringify(programs));
  await writeFile(join(fixture, "lib/map-utils.mts"), await readFile(mapUtils));

  const { PROGRAM_IDS, PROGRAM_LABELS, PROGRAM_COLORS } = await import(
    pathToFileURL(join(fixture, "lib/map-utils.mts")).href
  );
  assert.deepEqual(PROGRAM_IDS, Object.keys(programs));
  assert.equal(PROGRAM_LABELS["example-program"], "Example Program");
  assert.equal(PROGRAM_COLORS["example-program"], "#123456");
});

test("every bundled deployment references configured program metadata", async () => {
  const deploymentsUrl = new URL("../public/deployments.json", import.meta.url);
  const { deployments } = JSON.parse(await readFile(deploymentsUrl, "utf8"));
  const programs = JSON.parse(await readFile(programConfig, "utf8"));

  for (const [id, { label, color }] of Object.entries(programs)) {
    assert.ok(label.trim(), `${id} needs a label`);
    assert.match(color, /^#[0-9a-f]{6}$/i, `${id} needs a hex color`);
  }
  for (const { program } of deployments) {
    assert.ok(Object.hasOwn(programs, program), `Unknown program: ${program}`);
  }
});
