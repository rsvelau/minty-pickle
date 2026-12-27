// An error report's stack (docs/ONLINE.md, "Error reports") read back as places in the source. The live code is squeezed
// into one file, so its line numbers say nothing by themselves: this builds that same code again, with a map.
//   node tools/read-error.mjs <commit, the report's `build`> < stack.txt
import { execFileSync } from 'child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'fs';
import { SourceMap } from 'module';
import { tmpdir } from 'os';
import { join } from 'path';

const commit = process.argv[2];
if (!/^[0-9a-f]{7,40}$/.test(commit ?? '')) { console.error('node tools/read-error.mjs <commit> < stack.txt'); process.exit(1); }
const root = new URL('..', import.meta.url).pathname;
const stack = readFileSync(0, 'utf8').replaceAll('\\n', '\n');
const dir = mkdtempSync(join(tmpdir(), 'read-error-'));
const git = (...a) => execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
try {
  git('worktree', 'add', '--detach', join(dir, 'src'), commit);
  symlinkSync(join(root, 'node_modules'), join(dir, 'src/node_modules'));
  execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--sourcemap', 'hidden', '--outDir', join(dir, 'out')],
    { cwd: join(dir, 'src'), stdio: 'ignore', env: { ...process.env, VITE_EDITION: 'player', VITE_SERVER_URL: '/play' } });
  const js = readdirSync(join(dir, 'out/assets')).find((f) => /^index-.*\.js$/.test(f));
  const map = new SourceMap(JSON.parse(readFileSync(join(dir, 'out/assets', `${js}.map`), 'utf8')));
  const named = stack.match(/index-[\w-]+\.js/)?.[0];
  if (named && named !== js) console.log(`(Careful: the report is from ${named}, and this commit builds ${js}.)`);
  for (const line of stack.split('\n')) {
    const at = line.match(/index-[\w-]+\.js:(\d+):(\d+)/);
    const e = at && map.findEntry(at[1] - 1, at[2] - 1);
    console.log(e?.originalSource ? `${e.originalSource.replace(/^(\.\.\/)+(src\/(?=src\/))?/, '')}:${e.originalLine + 1}:${e.originalColumn + 1}  ${e.name ?? ''}` : line);
  }
} finally {
  try { git('worktree', 'remove', '--force', join(dir, 'src')); } catch { /* never made */ }
  rmSync(dir, { recursive: true, force: true });
}
