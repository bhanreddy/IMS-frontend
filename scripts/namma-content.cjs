'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const sounds = ['attendance_absent_alert', 'busconfirmation', 'diary_alert', 'voice_alert', 'emergency', 'fee_reminder', 'bus_present'];
const placeholders = text => (text.match(/{{[^}]+}}/g) || []).sort();

function compare(source, translation, key) {
  if (typeof source === 'string') {
    assert(typeof translation === 'string' && (!source.trim() || translation.trim()), 'Missing Kannada text at ' + key);
    assert(!/[\u0C00-\u0C7F]/u.test(translation), 'Telugu characters in Kannada text at ' + key);
    assert.deepEqual(placeholders(translation), placeholders(source), 'Kannada placeholders differ at ' + key);
    return;
  }
  for (const [name, value] of Object.entries(source)) compare(value, translation?.[name], key + '.' + name);
}

function checkTours(obj, translations) {
  if (!obj || typeof obj !== 'object') return;
  if (Object.hasOwn(obj, 'en') && Object.hasOwn(obj, 'te')) {
    for (const text of [obj.en].flat()) compare(text, translations[text], 'tour ' + text.slice(0, 70));
  } else {
    for (const value of Object.values(obj)) checkTours(value, translations);
  }
}

function checkKannada(folder, sourceDir, brand, mapped) {
  assert(brand.defaultLanguage === 'kn' && brand.localName, 'Missing Namma default language or Kannada name');
  const inputs = new Map(mapped.map(f => [f.to, f.from]));
  const resource = name => {
    const file = inputs.get('src/Locale/' + name + '.json');
    assert(file, 'Missing Namma resource ' + name);
    return read(file);
  };
  const allowed = new Set(['kn.json', 'en-overrides.json', 'notifications.json', 'extras.json', 'tours/kn.json']);
  for (const file of inputs.keys()) {
    if (file.startsWith('src/Locale/')) assert(allowed.has(file.substring(11)), 'Unexpected Namma locale file ' + file);
  }
  const en = read(path.join(sourceDir, 'src/Locale/en.json'));
  const kn = resource('kn');
  compare(en, kn, 'kn');
  assert(/[\u0C80-\u0CFF]/u.test(kn.manaEntry?.signIn), 'Missing Kannada login label');
  assert(resource('extras').diary && resource('en-overrides').regional, 'Missing Namma regional copy');
  const notifications = resource('notifications');
  const titles = fs.readFileSync(path.join(sourceDir, 'src/services/notificationTranslations.ts'), 'utf8');
  for (const [, type] of titles.matchAll(/^\s+([A-Z_]+):\s*\{/gm)) {
    assert(notifications[type]?.trim(), 'Missing Kannada notification ' + type);
  }
  const tours = resource('tours/kn');
  for (const name of ['catalog', 'extended-catalog', 'categories']) {
    checkTours(read(path.join(sourceDir, 'src/features/app-tour/content', name + '.json')), tours);
  }
  for (const sound of sounds) {
    const dest = 'assets/sounds/' + sound + '.wav';
    const file = inputs.get(dest);
    assert(file, 'Missing Kannada audio ' + dest);
    const wav = fs.readFileSync(file);
    assert(wav.length > 44 && wav.toString('ascii', 0, 4) === 'RIFF' && wav.toString('ascii', 8, 12) === 'WAVE' &&
      !wav.equals(fs.readFileSync(path.join(sourceDir, dest))), 'Invalid or inherited Kannada alert ' + dest);
  }
  assert(!inputs.has('assets/sounds/notification_default.wav'), 'The shared school bell must be retained');
}

function assembleKannada(work) {
  const file = name => path.join(work, 'src/Locale', name + '.json');
  const get = name => read(file(name));
  const save = (name, obj) => fs.writeFileSync(file(name), JSON.stringify(obj, null, 2) + '\n');
  const en = get('en');
  const merge = (target, overrides) => {
    for (const [key, value] of Object.entries(overrides)) {
      assert(!['__proto__', 'constructor', 'prototype'].includes(key), 'Unsafe translation key');
      if (typeof value === 'string') {
        if (typeof target[key] === 'string') assert.deepEqual(placeholders(value), placeholders(target[key]));
        target[key] = value;
      } else merge(target[key] ??= {}, value);
    }
  };
  merge(en, get('en-overrides'));
  save('en', en);
  save('regional', { ...get('extras'), notifications: get('notifications'), tours: get('tours/kn') });
  for (const input of ['extras', 'notifications', 'tours/kn', 'en-overrides']) fs.unlinkSync(file(input));
}

module.exports = { checkKannada, assembleKannada };
