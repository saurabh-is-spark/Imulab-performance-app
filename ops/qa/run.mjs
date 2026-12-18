import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { matrix, integrationBlockers } from '../../tests/security/fixtures/access-matrix.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const selected = process.argv[2] ?? 'all';
const outputIndex = process.argv.indexOf('--output');
if (outputIndex !== -1 && !process.argv[outputIndex + 1]) throw new Error('--output requires a directory');
const output = outputIndex === -1 ? fs.mkdtempSync(path.join(os.tmpdir(), 'imulab-qa-evidence-')) : path.resolve(process.argv[outputIndex + 1]);
fs.mkdirSync(output, { recursive: true });

const env = { ...process.env, CI: '1', EXPO_OFFLINE: '1', EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1', NO_COLOR: '1' };
for (const key of Object.keys(env)) {
  if (/^(ANTHROPIC|GARMIN|ALDERLEY|DEFAULT_LAB|IMULAB|EXPO_PUBLIC)/.test(key)) delete env[key];
}
const networkGuard = path.join(root, 'tests/security/network-guard.mjs');
const client = path.join(root, 'imulab-client');
const backend = path.join(root, 'imulab-backend');
function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) return [];
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(entryPath) : [entryPath];
  });
}
const jobs = {
  type: [{ command: process.execPath, args: ['node_modules/typescript/bin/tsc', '--noEmit', '--pretty', 'false'], cwd: client }],
  lint: [{ command: 'npm', args: ['run', 'lint'], cwd: client }],
  'lint-full': [{ command: process.execPath, args: ['node_modules/eslint/bin/eslint.js', '.', '--no-cache', '--format', 'json', '--output-file', path.join(output, 'lint-full.json')], cwd: client }],
  syntax: walk(backend).filter((file) => file.endsWith('.mjs')).sort().map((file) => ({ command: process.execPath, args: ['--check', file] })),
  lab: [{ command: 'npm', args: ['run', 'check'], cwd: backend, guarded: true }],
  contracts: [{ command: process.execPath, args: ['--test', ...walk(path.join(root, 'tests/contracts')).filter((file) => file.endsWith('.test.mjs')).sort()], guarded: true }],
  security: [{ command: process.execPath, args: ['--test', path.join(root, 'tests/security/regression.test.mjs')], guarded: true }],
  audit: [{ command: process.execPath, args: [path.join(root, 'tests/security/audit-probe.mjs')], guarded: true }],
};
if (selected !== 'all' && !Object.hasOwn(jobs, selected)) throw new Error('Unknown check: ' + selected);
const git = (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout?.trim();
const report = {
  timestamp: new Date().toISOString(),
  commit: git(['rev-parse', 'HEAD']),
  historicalInventorySnapshot: JSON.parse(fs.readFileSync(path.join(root, 'tests/contracts/fixtures/provider-inventory.json'), 'utf8')).baseline,
  sourceIdentityNote: 'commit is the tested HEAD; dirty reports uncommitted changes. historicalInventorySnapshot (formerly applicationSnapshot) is only the historical provider-inventory baseline, not the tested application revision.',
  branch: git(['branch', '--show-current']),
  dirty: Boolean(git(['status', '--porcelain'])),
  node: process.version,
  npm: spawnSync('npm', ['--version'], { encoding: 'utf8' }).stdout?.trim(),
  platform: process.platform + '/' + process.arch,
  lockfileHashes: Object.fromEntries(['imulab-client/package-lock.json', 'imulab-backend/package-lock.json'].map((file) => [file, createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')])),
  releaseAuthorized: false,
  integrationStatus: 'BLOCKED: QA-02 fixtures require real actor/session/grant integration',
  matrix: { total: matrix.length, runnable: matrix.filter((row) => row.execution === 'local-regression').length, blocked: matrix.filter((row) => row.execution !== 'local-regression').length },
  integrationBlockers,
  checks: [],
};
for (const [name, commands] of Object.entries(jobs)) {
  if (selected !== 'all' && name !== selected) continue;
  const started = Date.now();
  const results = commands.map(({ command, args, cwd = root, guarded }) => {
    const result = spawnSync(command, args, { cwd, env: { ...env, NODE_OPTIONS: guarded ? '--import=' + networkGuard : '' }, encoding: 'utf8', timeout: 180000, maxBuffer: 16 * 1024 * 1024 });
    return { command: [path.basename(command), ...args.map((argument) => argument.replace(root + '/', ''))].join(' '), exitCode: result.status, signal: result.signal, output: (result.stdout ?? '') + (result.stderr ?? '') + (result.error ? '\n' + result.error.message : '') };
  });
  const log = results.map((result) => '$ ' + result.command + '\n' + result.output).join('\n');
  const logFile = name + '.log';
  fs.writeFileSync(path.join(output, logFile), log);
  const commandsPassed = results.every((result) => result.exitCode === 0);
  const pending = name === 'security' && report.matrix.blocked > 0;
  const status = !commandsPassed ? 'FAIL' : pending ? 'BLOCKED' : name === 'audit' ? 'OBSERVED' : 'PASS';
  report.checks.push({ name, status, durationMs: Date.now() - started, commandCount: commands.length, exits: results.map((result) => result.exitCode), log: logFile });
  if (name === 'lint-full' && fs.existsSync(path.join(output, 'lint-full.json'))) {
    const lint = JSON.parse(fs.readFileSync(path.join(output, 'lint-full.json'), 'utf8'));
    const tracked = new Set((git(['ls-files', '-z', '--', 'imulab-client']) ?? '').split('\0'));
    report.fullLint = { files: lint.length, errors: 0, trackedWarnings: 0, generatedWarnings: 0, otherWarnings: 0 };
    for (const file of lint) {
      report.fullLint.errors += file.errorCount;
      const relative = path.relative(root, file.filePath).split(path.sep).join('/');
      if (tracked.has(relative)) report.fullLint.trackedWarnings += file.warningCount;
      else if (relative.startsWith('imulab-client/.expo/')) report.fullLint.generatedWarnings += file.warningCount;
      else report.fullLint.otherWarnings += file.warningCount;
    }
  }
  console.log(name + ': ' + status + ' (' + commands.length + ' command(s)); ' + path.join(output, logFile));
}
fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
console.log('QA-02 matrix: ' + report.matrix.runnable + ' runnable, ' + report.matrix.blocked + ' blocked. No passing integration claim.');
console.log('Evidence: ' + path.join(output, 'summary.json'));
process.exitCode = report.checks.some((check) => ['FAIL', 'BLOCKED'].includes(check.status)) ? 1 : 0;
