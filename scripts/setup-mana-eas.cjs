#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { loadConfig, inspectSchool, authenticate } = require('./release-schools.cjs');
const { regional } = require('./regional-release.cjs');

// Use a temporary static app.json. "eas init" cannot safely rewrite the
// dynamic app.config.js, and must never link the active single-school app.
async function setup(argv, configFile = path.join(__dirname, 'school-release.config.json'), target = 'mana') {
  const variant = regional({ key: target });
  assert(variant, 'Unknown regional target');
  assert(argv.every(a => ['--execute', '--dry-run', '--credentials'].includes(a)) &&
    !(argv.includes('--execute') && argv.includes('--dry-run')), 'Usage: setup:' + target + '-eas [-- --execute] [--credentials]');
  const config = loadConfig(configFile);
  const school = inspectSchool(config, config.schools.find(s => s.key === target));
  const appFile = path.join(school.folderPath, 'app.json');
  const firebase = path.join(school.folderPath, 'google-services.json');
  const signing = argv.includes('--credentials');
  console.log(signing ? 'Manage Android signing for ' + variant.expoName :
    'Link ' + variant.expoName + ' and configure its project-scoped production variables.');
  if (!fs.existsSync(firebase)) console.log(variant.label + ' is missing its Firebase file. Add it to the SSD, then repeat setup to enable builds.');
  if (!argv.includes('--execute')) {
    console.log('Dry run only. No login, project, environment or signing changes.');
    return;
  }
  if (signing) assert(school.app.extra?.eas?.projectId, 'Link the project first using setup:' + target + '-eas -- --execute');
  const eas = path.join(config.sourceDir, 'node_modules/.bin/eas');
  const env = await authenticate(config, school, eas);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), target + '-eas-'));
  const run = (args, capture = false) => execFileSync(eas, args, {
    cwd, env, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  try {
    const originalApp = fs.readFileSync(appFile, 'utf8');
    const originalConfig = fs.readFileSync(configFile, 'utf8');
    const { name, slug, owner, version, extra, android: { package: androidPackage } } = school.app;
    const temporary = path.join(cwd, 'app.json');
    fs.writeFileSync(temporary, JSON.stringify({ expo: { name, slug, owner, version, extra, android: { package: androidPackage } } }));
    fs.copyFileSync(path.join(config.sourceDir, 'package.json'), path.join(cwd, 'package.json'));
    fs.copyFileSync(path.join(school.folderPath, 'eas.json'), path.join(cwd, 'eas.json'));
    fs.symlinkSync(path.join(config.sourceDir, 'node_modules'), path.join(cwd, 'node_modules'), 'dir');
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd });
    if (!extra?.eas?.projectId) run(['init']);
    const id = JSON.parse(fs.readFileSync(temporary, 'utf8')).expo.extra?.eas?.projectId;
    assert(/^[0-9a-f-]{36}$/i.test(id), 'EAS did not return a project ID');
    variant.verifyProject(run(['project:info'], true), id);
    if (signing) return run(['credentials', '--platform', 'android']);
    if (!extra?.eas?.projectId) {
      const updated = JSON.parse(originalApp);
      updated.expo.extra = { ...updated.expo.extra, eas: { projectId: id } };
      const release = JSON.parse(originalConfig);
      release.schools.find(s => s.key === target).expected.projectId = id;
      assert(fs.readFileSync(appFile, 'utf8') === originalApp && fs.readFileSync(configFile, 'utf8') === originalConfig,
        'Release files changed during setup. Retry without overwriting edits.');
      const write = (file, text) => {
        const tmp = file + '.' + process.pid + '.tmp';
        fs.writeFileSync(tmp, text, { flag: 'wx' });
        fs.renameSync(tmp, file);
      };
      write(appFile, JSON.stringify(updated, null, 2) + '\n');
      try { write(configFile, JSON.stringify(release, null, 2) + '\n'); }
      catch (error) { write(appFile, originalApp); throw error; }
    }
    for (const key of variant.publicKeys) {
      run(['env:create', 'production', '--scope', 'project', '--name', key,
        '--value', school.env[key], '--type', 'string', '--visibility', 'plaintext']);
    }
    if (fs.existsSync(firebase)) {
      variant.checkFirebase(firebase);
      run(['env:create', 'production', '--scope', 'project', '--name', variant.fileVariable,
        '--value', firebase, '--type', 'file', '--visibility', 'secret']);
    }
    console.log('Verified project ' + variant.expoName + '. No builds submitted.');
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

module.exports = { setup };
if (require.main === module) setup(process.argv.slice(2)).catch(error => {
  console.error('Setup stopped: ' + (error.cmd ? 'EAS command failed. See CLI output above.' : error.message));
  process.exitCode = 1;
});
