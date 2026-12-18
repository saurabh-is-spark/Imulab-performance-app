import { execFileSync } from 'node:child_process';
import { preparationInventory } from '../../tests/security/selected-adapter.mjs';
import { matrix } from '../../tests/security/fixtures/access-matrix.mjs';

const root = new URL('../../', import.meta.url);
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const report = await preparationInventory();
console.log(JSON.stringify({
  testedHead: git('rev-parse', 'HEAD'),
  dirty: Boolean(git('status', '--porcelain')),
  ...report,
  matrix: { total: matrix.length, runnable: matrix.filter((row) => row.execution === 'local-regression').length, blocked: matrix.filter((row) => row.execution !== 'local-regression').length },
}, null, 2));
process.exitCode = 2;
