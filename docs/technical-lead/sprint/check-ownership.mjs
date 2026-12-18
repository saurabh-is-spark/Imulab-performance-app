#!/usr/bin/env node
// Local integration gate; no application or remote repository mutations.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: directory, encoding: 'utf8' }).trim();
const git = (...args) => execFileSync('git', args, { cwd: options.worktree ? path.resolve(options.worktree) : root, encoding: 'utf8' });
const map = JSON.parse(fs.readFileSync(path.join(directory, 'ownership.json'), 'utf8'));
const args = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--committed-only') options.committedOnly = true;
  else if (['--owner', '--base', '--head', '--worktree'].includes(args[i]) && args[i + 1] && !args[i + 1].startsWith('--')) options[args[i].slice(2)] = args[++i];
  else throw new Error('Usage: --owner OWNER --base COMMIT [--head COMMIT] [--worktree PATH] [--committed-only]');
}
const owners = new Set(['TL', 'CORE', 'ATHLETE', 'LAB', 'WEAR', 'COACH', 'COMMERCE', 'EXPERIENCE', 'QA']);
if (!owners.has(options.owner) || !options.base) throw new Error('Valid --owner and --base are required.');
const candidateRoot = git('rev-parse', '--show-toplevel').trim();
const controlCommon = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim();
const candidateCommon = git('rev-parse', '--path-format=absolute', '--git-common-dir').trim();
if (fs.realpathSync(controlCommon) !== fs.realpathSync(candidateCommon)) throw new Error('Candidate must be a worktree of the same repository.');
const resolve = ref => git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim();
const base = resolve(options.base);
const head = resolve(options.head || 'HEAD');
const baseline = JSON.parse(fs.readFileSync(path.join(directory, 'baseline-lock.json'), 'utf8'));
for (const entry of baseline.files) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, entry.path))).digest('hex');
  if (actual !== entry.sha256) throw new Error(`Accepted baseline changed: ${entry.path}; record an explicit amendment.`);
}
const sourceHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, map.source))).digest('hex');
if (sourceHash !== map.sourceSha256) throw new Error('Accepted ownership source changed; record an amendment and review the derivative map.');
const original = git('ls-tree', '-rz', '--name-only', map.applicationBaseline).split('\0').filter(Boolean);
if (original.length !== 186 || original.some(p => !map.existingFiles[p]) || Object.keys(map.existingFiles).length !== original.length) throw new Error('Original ownership coverage differs from the accepted 186-file baseline.');

function ownerFor(p) {
  if (map.existingFiles[p]) return map.existingFiles[p];
  // Explicit assignments are needed before any migration may enter a broad domain prefix.
  if (map.newExactFiles[p]) return map.newExactFiles[p];
  if (/(^|\/)(migrations?|schema)(\/|\.)/i.test(p)) return null;
  if (p.startsWith('imulab-client/app/') && p.endsWith('/_layout.tsx')) return { owner: 'TL', tlReview: true };
  const matches = map.newPrefixes.filter(rule => p.startsWith(rule.prefix)).sort((a, b) => b.prefix.length - a.prefix.length);
  return matches[0] || null;
}
const split = text => text.split('\0').filter(Boolean);
const changed = new Set(split(git('diff', '--no-renames', '--name-only', '-z', base, head, '--')));
if (!options.committedOnly) {
  for (const p of split(git('diff', '--no-renames', '--name-only', '-z', 'HEAD', '--'))) changed.add(p);
  for (const p of split(git('ls-files', '--others', '--exclude-standard', '-z'))) changed.add(p);
}
const denied = [], review = [];
for (const p of [...changed].sort()) {
  const rule = ownerFor(p);
  if (!rule || rule.owner !== options.owner) denied.push({ path: p, primaryEditor: rule?.owner || 'UNASSIGNED' });
  if (rule?.tlReview) review.push(p);
}
console.log(JSON.stringify({ passed: denied.length === 0, owner: options.owner, worktree: candidateRoot, base, head, checkedFiles: changed.size, originalCoverage: original.length, denied, tlReviewRequired: review, note: 'Local path gate only; semantic contract/schema review and exact-commit acceptance evidence are still required.' }, null, 2));
process.exitCode = denied.length ? 1 : 0;
