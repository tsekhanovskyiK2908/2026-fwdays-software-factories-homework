// Runs Stryker on the files changed for a story and records the result. It is not a gate: it always exits 0
// once the result, or the reason why there is none, is recorded. From homework/:
//   node factory/scripts/mutation.mjs US-001
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { print, redact } from '../hooks/shared.mjs';
import { APP, FACTORY, WORKSPACE, change, short, story } from './gate-lib.mjs';

const [id] = process.argv.slice(2);
if (!/^US-\d+$/.test(id ?? '')) {
  print('Usage: mutation.mjs US-<number>\n');
  process.exit(64);
}
const us = story(id);
const diff = change();
const app = join(WORKSPACE, APP);
// main.ts and the app's configuration files hold no behaviour of their own.
const files = diff.files
  .filter((f) => f.sha256 && /^alerts-statistic\/src\/.*\.ts$/.test(f.path) && !/(\.spec|\.config|\.routes|\/main)\.ts$/.test(f.path))
  .map((f) => f.path.slice(APP.length + 1));

const lines = [`## ${id}, change ${short(diff.sha256)}`, '', `- **Date:** ${new Date().toISOString()}`, `- **Story hash:** ${us.sha256}`, `- **Change hash:** ${diff.sha256}`, `- **Files:** ${files.join(', ') || 'none'}`];
const record = (text) => {
  mkdirSync(join(FACTORY, 'logs'), { recursive: true });
  const file = join(FACTORY, 'logs', 'mutation.md');
  if (!existsSync(file)) appendFileSync(file, '# Mutation runs\n');
  appendFileSync(file, `\n${lines.concat(text).join('\n')}\n`);
  print(`${text.join('\n')}\n[mutation] recorded in factory/logs/mutation.md\n`);
  process.exit(0);
};
if (!files.length) record(['- **Result:** not run, because no file with behaviour changed']);
if (files.some((f) => !/^[\w./-]+$/.test(f))) record(['- **Result:** could not run, because a file name has unusual characters']);

const report = join(app, 'reports', 'mutation.json');
rmSync(report, { force: true });
const run = spawnSync(`npx --no -- stryker run --mutate ${files.join(',')}`, { cwd: app, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const output = `${run.stdout ?? ''}${run.stderr ?? ''}`;
print(output);
if (!existsSync(report)) {
  const reason = redact(output.replace(/\u001b\[[0-9;]*m/g, '')).split('\n').filter((l) => /error/i.test(l)).slice(0, 3).join(' ').replace(/\s+/g, ' ');
  record([`- **Result:** Stryker could not run (exit code ${run.status}). ${reason.slice(0, 500)}`]);
}

const mutants = Object.entries(JSON.parse(readFileSync(report, 'utf8')).files).flatMap(([file, f]) => f.mutants.map((m) => ({ file, ...m })));
const count = (...states) => mutants.filter((m) => states.includes(m.status)).length;
const caught = count('Killed', 'Timeout');
const missed = mutants.filter((m) => ['Survived', 'NoCoverage'].includes(m.status));
const valid = caught + missed.length;
const cell = (text) => String(text).replace(/\s+/g, ' ').slice(0, 120).replaceAll('\\', '\\\\').replaceAll('|', '\\|');
record([
  `- **Score:** ${valid ? `${((100 * caught) / valid).toFixed(1)}% (${caught} of ${valid} mutants caught)` : 'none, because there was nothing to mutate'}`,
  `- **Not usable:** ${mutants.length - valid}`,
  ...(missed.length
    ? ['', 'Surviving mutants. For each, FE-maker adds a test or notes why none is needed:', '', '| Place | Change | Status | What was done |', '| --- | --- | --- | --- |',
       ...missed.map((m) => `| ${APP}/${m.file}:${m.location.start.line} | ${cell(m.mutatorName)}: \`${cell(m.replacement)}\` | ${m.status} | |`)]
    : []),
]);
