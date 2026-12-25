// PreToolUse hook for Bash and PowerShell: blocks pushing, package installation, checks run
// outside attempts.mjs, and resetting the attempt count.
// Exit 0 = no objection, exit 2 = blocked. Any error blocks.
// It catches ordinary mistakes. It is not a sandbox: a command can hide what it runs.
import { block, readInput } from './shared.mjs';

// Removes text that is input to a command, not a command: here-documents and PowerShell here-strings.
const withoutHereText = (line) =>
  line
    .replace(/<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)??[ \t]*\2[ \t]*(?=\r?\n|$|\))/g, '$3')
    .replace(/@(['"])[ \t]*\r?\n[\s\S]*?\r?\n\1@/g, "''");

// Splits a command line into simple commands, each a list of words. Quotes are respected.
function split(line) {
  const commands = [[]];
  let word = null;
  let quote = null;
  const endWord = () => {
    if (word !== null) commands.at(-1).push(word);
    word = null;
  };
  let comment = false;
  for (const c of withoutHereText(line).replace(/[\\`]\r?\n/g, ' ')) {
    if (comment && c !== '\n') continue;
    comment = false;
    if (quote) {
      if (c === quote) quote = null;
      else word += c;
    } else if (c === '#' && word === null) {
      comment = true;
    } else if (c === '"' || c === "'") {
      quote = c;
      word ??= '';
    } else if (';|&\n(){}'.includes(c)) {
      endWord();
      commands.push([]);
    } else if (/\s/.test(c)) endWord();
    else word = (word ?? '') + c;
  }
  endWord();
  return commands.filter((words) => words.length);
}

const program = (word) => word.split(/[\\/]/).at(-1).toLowerCase().replace(/\.(exe|cmd|ps1|bat)$/, '');
const GIT_VALUE_OPTIONS = ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env'];
const PACKAGE_VALUE_OPTIONS = ['--prefix', '-C', '--dir', '--cwd', '--filter', '-F', '--workspace', '-w', '--registry', '--cache', '--userconfig', '--loglevel'];
const INSTALL = {
  npm: ['install', 'i', 'in', 'ins', 'isntall', 'add', 'ci', 'clean-install', 'install-test', 'it', 'cit', 'update', 'up', 'upgrade', 'udpate', 'exec', 'x', 'create', 'init', 'link', 'ln', 'dedupe'],
  pnpm: ['install', 'i', 'add', 'update', 'up', 'upgrade', 'dlx', 'create', 'link', 'import'],
  yarn: ['', 'install', 'add', 'up', 'upgrade', 'dlx', 'create', 'global', 'link'],
  bun: ['install', 'i', 'add', 'update', 'x', 'create', 'link'],
  corepack: ['install', 'use', 'up', 'prepare', 'enable'],
  ng: ['add', 'update', 'new', 'n'],
};
const RUNNERS = ['npx', 'bunx', 'pnpx'];
const WRAPPERS = ['env', 'command', 'exec', 'time', 'nohup', 'sudo', 'then', 'do', 'else', '!'];

const RUN_CHECKS = 'run checks with "node factory/hooks/attempts.mjs run US-<number> <eslint|typecheck|unit-tests|build>", so that failed attempts are counted.';
const isCheck = (name, args) => {
  const sub = args.find((x) => !x.startsWith('-')) ?? '';
  return ['vitest', 'eslint', 'tsc', 'ngc'].includes(name) || (name === 'ng' && ['test', 't', 'lint', 'build', 'b'].includes(sub));
};

function check(words) {
  let i = 0;
  while (i < words.length && (/^\w+=/.test(words[i]) || WRAPPERS.includes(words[i]))) i++;
  if (i >= words.length) return null;
  const name = program(words[i]);
  const args = words.slice(i + 1);

  if (name === 'git') {
    let a = 0;
    while (args[a]?.startsWith('-')) a += GIT_VALUE_OPTIONS.includes(args[a]) ? 2 : 1;
    return args[a]?.toLowerCase() === 'push' ? 'agents never push. The human reviews and pushes.' : null;
  }

  if (isCheck(name, args)) return RUN_CHECKS;
  if (name === 'node') {
    const script = args.findIndex((x) => program(x) === 'attempts.mjs');
    if (script >= 0 && args[script + 1] === 'reset') return 'only the human can allow more attempts. The main chat records the reset.';
  }

  const install = 'installing packages needs the human\'s approval. Report the package, version, reason, and whether it is a runtime or development dependency. The main chat asks the human and runs the approved command.';
  // "--no" makes npx and npm exec fail instead of downloading.
  // npx reads its own options only before the tool's name.
  const end = args.findIndex((x) => x === '--' || (RUNNERS.includes(name) && !x.startsWith('-')));
  const noDownload = (end < 0 ? args : args.slice(0, end)).some((x) => ['--no', '--no-install', '--yes=false'].includes(x));
  if (RUNNERS.includes(name)) {
    if (noDownload) return end >= 0 && isCheck(program(args[end]), args.slice(end + 1)) ? RUN_CHECKS : null;
    return `${install} To run a tool that is already installed, use "npx --no <tool>".`;
  }
  if (Object.hasOwn(INSTALL, name)) {
    const sub = args.find((x, n) => !x.startsWith('-') && !PACKAGE_VALUE_OPTIONS.includes(args[n - 1])) ?? '';
    if (['exec', 'x'].includes(sub) && noDownload) return end >= 0 && isCheck(program(args[end + 1] ?? ''), args.slice(end + 2)) ? RUN_CHECKS : null;
    const script = ['run', 'run-script'].includes(sub) ? args[args.indexOf(sub) + 1] ?? '' : sub;
    if (name !== 'ng' && (['test', 't', 'tst'].includes(sub) || (script !== sub && /test|lint|build|type/i.test(script)))) return RUN_CHECKS;
    if (name === 'yarn' && sub === '' && args.length) return null;
    if (INSTALL[name].includes(sub.toLowerCase())) return install;
  }
  return null;
}

let input;
try {
  input = readInput();
  const command = input.tool_input?.command;
  if (typeof command !== 'string') block('command-guard', input, 'the call has no command.');
  for (const words of split(command)) {
    const reason = check(words);
    if (reason) block('command-guard', input, reason);
  }
} catch (error) {
  block('command-guard', input, `the check failed (${error.message}).`);
}
