'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

// Only runtime, tests and build inputs belong in the generated repository.
// Excludes local database utilities, screenshots, other schools and deployment tooling.
function include(file) {
  if (/(^|\/)(build|\.gradle|\.cxx|\.kotlin|Pods|coverage)(\/|$)/.test(file)) return false;
  if (/^(google-services\.json|GoogleService-Info\.plist|src\/constants\/schoolConfig\.ts)$/.test(file)) return false;
  if (/^(app|assets|components|modules|patches|plugins|src)\//.test(file)) return true;
  return /^(\.gitignore|SchoolBackground\.tsx|index\.js|(?:app|eas|package|package-lock|tsconfig(?:\.question-bank-check)?|vercel)\.json|(?:babel\.config|eslint\.config|jest\.config|jest\.setup|metro\.config)\.js|wrangler\.jsonc|scripts\/(?:MANA-README\.md|(?:run-tests|bump-version|build-tour-catalog|check-release-types|fluency-native-feasibility|prepare_fluency_native)\.(?:js|cjs|py)|android-tests\/.+))$/.test(file);
}

const { checkKannada, assembleKannada } = require('./namma-content.cjs');

const variants = {
  mana: create('mana', 'Mana', 'bhanreddy/Mana-School-app-nexsyrus', 'telugu'),
  namma: create('namma', 'Namma', 'bhanreddy/Namma-School-Nexsyrus', 'kannada'),
};
function regional(school) {
  return Object.hasOwn(variants, school.key) ? variants[school.key] : undefined;
}
module.exports = { regional, include };

// Bind each target to its permitted GitHub, Expo, Firebase and branding identities.
function create(key, label, repository, language) {
  const expoName = '@bhan_reddy/' + key + '-school';
  const packageName = 'com.nexsyrus.' + key + 'school';
  const logo = 'assets/images/' + key + '-school-' + language + '-logo.png';
  const publicKeys = ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'];
  const fileVariable = key.toUpperCase() + '_ANDROID_GOOGLE_SERVICES_FILE';
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  function checkFirebase(file) {
    assert(fs.lstatSync(file).isFile(), `Use a regular ${label} Firebase file`);
    const services = read(file);
    if (key === 'namma') {
      const client = services.client?.[0];
      assert(services.client?.length === 1 && client?.client_info?.mobilesdk_app_id?.startsWith('1:' + services.project_info?.project_number + ':android:') &&
        client.api_key?.some(k => k.current_key?.trim()), 'Use the single Namma Firebase registration on the SSD');
    }
    assert(services.project_info?.project_id === 'testapp-7dd9e' &&
      services.client?.some(c => c.client_info?.android_client_info?.package_name === packageName),
    `${label} needs its own ${packageName} registration in the shared Firebase project`);
  }

  function inspect(school, app, env, folder, mapped, eas, sourceDir) {
    const expected = school.expected;
    assert(school.repo === 'https://github.com/' + repository + '.git' && school.branch === 'main' &&
      school.explicitOnly === true && school.account === 'bhan_reddy' && school.profile === 'production', `Invalid ${label} release destination`);
    assert(app.owner === expected.owner && app.slug === expected.slug && '@' + app.owner + '/' + app.slug === expoName &&
      app.name === label + ' School' && app.scheme === key + 'school' && app.android.package === packageName &&
      app.ios?.bundleIdentifier === packageName && expected.androidPackage === packageName, `Incorrect ${label} app identity`);
    const id = app.extra?.eas?.projectId ?? null;
    assert(id === expected.projectId && (id === null || /^[0-9a-f-]{36}$/i.test(id)), `${label} EAS project ID differs from release configuration`);
    assert(!app.android.googleServicesFile && !app.ios.googleServicesFile, `Use the ${label} file environment variables for Firebase`);
    assert(publicKeys.every(k => typeof env[k] === 'string' && env[k].trim()) &&
      Object.keys(env).every(k => publicKeys.includes(k)) && Object.values(eas.build).every(p => !Object.keys(p.env || {}).length),
      `${label} accepts only the three shared API/Supabase variables on SSD. Fixed school variables are forbidden.`);
    const brand = read(path.join(folder, 'constants/brand.json'));
    assert(brand.mode === key && brand.name === app.name && brand.tagline &&
      ['brick','deepRed','navy','cream','paper','gold','peach','mint'].every(k => /^#[0-9a-f]{6}$/i.test(brand.palette?.[k])),
      `Invalid ${label} brand data`);
    const destinations = new Set(mapped.map(f => f.to));
    for (const asset of ['app.config.js', 'wrangler.jsonc', 'src/config/brand.json', logo,
      'assets/images/' + key + '-school-adaptive.png', 'assets/images/' + key + '-school-notification.png']) {
      assert(destinations.has(asset), `Missing ${label} overlay: ` + asset);
    }
    if (key === 'namma') checkKannada(folder, sourceDir, brand, mapped);
    const blockers = [];
    if (!id) blockers.push(`EAS project not linked (npm run setup:${key}-eas -- --execute)`);
    const firebase = path.join(folder, 'google-services.json');
    if (!fs.existsSync(firebase)) blockers.push(`Missing ${label} Android registration at ` + firebase);
    else checkFirebase(firebase);
    return blockers;
  }

  function finalize(work) {
    const at = f => path.join(work, f);
    const write = (f, value) => fs.writeFileSync(at(f), JSON.stringify(value, null, 2) + '\n');
    const app = read(at('app.json')).expo;
    const pkg = read(at('package.json'));
    const lock = read(at('package-lock.json'));
    pkg.name = lock.name = lock.packages[''].name = app.slug;
    pkg.version = lock.version = lock.packages[''].version = app.version;
    for (const name of Object.keys(pkg.scripts)) {
      if (/^(?:push:|release:|setup:(?:mana|namma)|build:school-|tauri|desktop:build|reset-project)/.test(name)) delete pkg.scripts[name];
    }
    write('package.json', pkg);
    write('package-lock.json', lock);
    fs.renameSync(at('scripts/MANA-README.md'), at('README.md'));
    fs.writeFileSync(at('src/constants/schoolConfig.ts'), "export * from '../config/manaSchoolConfig';\n");
    for (const name of ['icon.png','icon-v2.png','schoolImage.png']) {
      fs.copyFileSync(at(logo), at('assets/images/' + name));
    }
    if (key === 'namma') {
      assembleKannada(work);
      const template = fs.readFileSync(at('README.md'), 'utf8');
      fs.writeFileSync(at('README.md'), template.replaceAll('Mana', 'Namma').replaceAll('mana', 'namma').replaceAll('MANA_', 'NAMMA_')
        + '\nKannada is the default. Switch to English from the header or settings. The language pack, voice credits and original branding are supplied by the Namma SSD folder.\n');
    }
    for (const lang of ['en', key === 'namma' ? 'kn' : 'te']) {
      const name = 'src/Locale/' + lang + '.json';
      const text = read(at(name));
      const { cameraSettings, dailyTitle, location, backgroundLocation } = text.manaEntry;
      text.qrLogin.cameraSettings = cameraSettings;
      text.schoolIMSV241 = app.name;
      if (dailyTitle) text.school_daily.title = dailyTitle;
      text.driver_ui.location_disclosure_body = location;
      text.driver_ui.location_disclosure_background_body = backgroundLocation;
      write(name, text);
    }
    fs.appendFileSync(at('.gitignore'), '\n/google-services.json\n/GoogleService-Info.plist\n**/android/.gradle/\n**/android/build/\n');
  }

  function verifyPrivate(school) {
    assert(school.repo === 'https://github.com/' + repository + '.git', `Unexpected ${label} remote`);
    const meta = JSON.parse(execFileSync('gh', ['repo', 'view', repository, '--json', 'nameWithOwner,isPrivate'], { encoding: 'utf8' }));
    assert(meta.nameWithOwner === repository && meta.isPrivate === true, `Refusing to publish ${label} to a public or different repository`);
  }

  function review(work, files) {
    for (const file of files) {
      assert(include(file) || ['app.config.js', 'README.md', 'src/constants/schoolConfig.ts'].includes(file), `Unexpected ${label} file: ` + file);
      const data = fs.readFileSync(path.join(work, file));
      if (data.includes(0)) continue;
      assert(!/(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s@]+@|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJ[\w-]{16,}\.eyJ[\w-]{16,}\.[\w-]{12,}|sb_secret_[\w-]{10,}|gh[pousr]_[a-zA-Z0-9]{30,}|sk_live_[a-zA-Z0-9]{12,}/.test(data.toString()),
        `Possible credential in ${label} release: ` + file);
    }
  }
  function verifyProject(output, id) {
    assert(id && output.split(/\s+/).includes(expoName) && output.split(/\s+/).includes(id), `Unexpected ${label} Expo project`);
  }

  return { label, inspect, include, finalize, verifyPrivate, review, checkFirebase, verifyProject, publicKeys, fileVariable, expoName };
}
