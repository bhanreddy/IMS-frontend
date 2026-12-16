#!/usr/bin/env node
'use strict';

// Pin selection here so the Karnataka shortcut can never run another batch.
async function run([action, ...args]) {
  if (action === 'setup') return require('./setup-mana-eas.cjs').setup(args, undefined, 'namma');
  if (!['push', 'release'].includes(action) || args.some(arg => !['--execute', '--dry-run', '--help'].includes(arg))) {
    throw new Error('Usage: node scripts/namma-release.cjs push|release|setup [--execute]');
  }
  return require('./release-schools.cjs').main(['--schools', 'namma', ...args], {
    requiredMode: action === 'push' ? 'git-only' : 'build', entrypoint: 'namma-release.cjs',
  });
}

if (require.main === module) run(process.argv.slice(2)).catch(error => {
  console.error('Namma stopped: ' + (error.cmd ? 'The external command failed. See its output above.' : error.message));
  process.exitCode = 1;
});
