// Part of the build script in package.json, which every deploy runs. It stops the build when the
// prompts or rules changed and ANSWER_VERSION did not, because open checks would then hand out
// old answers.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const code = createHash("sha256");
for (const file of ["model.ts", "labels.ts"]) code.update(read(file));
const expected = code.digest("hex").slice(0, 16);

if (!read("answer-version.ts").includes(`ANSWER_VERSION = "${expected}"`)) {
  console.error(`lib/model.ts or lib/labels.ts changed. Set ANSWER_VERSION in lib/answer-version.ts to "${expected}".`);
  process.exit(1);
}
