import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const scenarios = [
  'studio03_group_integrity',
  'studio03_selection',
  'studio03_geometry',
  'studio03_annotations',
  'studio03_science_input',
  'studio03_vectors',
  'studio03_image_feedback',
  'equation_navigation',
  'stability01_illustration',
  'stability01_backup',
];
const output = process.env.QO_TEST_OUTPUT_DIR || mkdtempSync(join(tmpdir(), 'quantum-stability-'));
let failures = 0;
for (const name of scenarios) {
  console.log(`Running ${name}`);
  const result = spawnSync(process.execPath, [`tests/${name}.cjs`], {
    stdio: 'inherit',
    env: { ...process.env, QO_TEST_OUTPUT_DIR: join(output, name) }
  });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) failures++;
}
console.log(`${scenarios.length - failures}/${scenarios.length} scenarios passed. Output: ${output}`);
process.exitCode = failures ? 1 : 0;
