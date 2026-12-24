/**
 * Reading and writing the config file. Before an older or unreadable file is
 * rewritten, a copy of it is kept next to it.
 */
const fs = require('fs');
const { randomUUID } = require('crypto');
const { SIZES, cssToSize } = require('./text-size');

const CONFIG_VERSION = 3;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function mergeConfigDefaults(defaultValue, loadedValue) {
  if (!isPlainObject(defaultValue) || !isPlainObject(loadedValue)) {
    return loadedValue === undefined ? defaultValue : loadedValue;
  }

  const merged = { ...defaultValue };
  for (const [key, value] of Object.entries(loadedValue)) {
    merged[key] = mergeConfigDefaults(defaultValue[key], value);
  }
  return merged;
}

function migrateFontToOutfit(settings) {
  const appearance = settings?.appearance;
  if (!appearance) return;

  const legacySansFonts = new Set(['system-ui', "'Inter'", 'Inter']);
  if (!appearance.timerFont || appearance.timerFont === 'ui-monospace' || legacySansFonts.has(appearance.timerFont)) {
    appearance.timerFont = 'Outfit';
  }
  if (!appearance.titleFont || legacySansFonts.has(appearance.titleFont)) {
    appearance.titleFont = 'Outfit';
  }
  if (!appearance.notesFont || legacySansFonts.has(appearance.notesFont)) {
    appearance.notesFont = 'Outfit';
  }
}

// Sizes used to be typed as CSS; now they are slider positions.
function migrateTextSizes(settings) {
  const appearance = settings?.appearance;
  if (!appearance) return;
  for (const key of Object.keys(SIZES)) {
    if (typeof appearance[key] === 'string' && appearance[key] !== 'auto') {
      appearance[key] = cssToSize(key, appearance[key]);
    }
  }
}

// Every playlist item needs its own id; copies and older items get a new one.
function ensureItemIds(playlists) {
  const seen = new Set();
  return playlists.map((item) => {
    const id = item.id && !seen.has(item.id) ? item.id : randomUUID();
    seen.add(id);
    return id === item.id ? item : { ...item, id };
  });
}

// Written to a temporary file first, so a crash mid-write cannot truncate the config.
function saveConfigFile(configPath, config) {
  const temporaryPath = `${configPath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify({ ...config, configVersion: CONFIG_VERSION }, null, 2));
  fs.renameSync(temporaryPath, configPath);
}

/** Returns the config to use: the file's contents laid over the defaults. */
function loadConfigFile(configPath, defaults, logger = console) {
  const config = { ...defaults };
  if (!fs.existsSync(configPath)) return config;

  let loaded;
  try {
    loaded = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!isPlainObject(loaded)) throw new Error('not a config object');
  } catch (err) {
    const backupPath = `${configPath}.unreadable-${Date.now()}`;
    fs.copyFileSync(configPath, backupPath);
    logger.error(`Config could not be read (${err.message}). A copy is at ${backupPath}`);
    return config;
  }

  const version = loaded.configVersion || 0;
  if (version !== CONFIG_VERSION) {
    fs.copyFileSync(configPath, `${configPath}.backup-v${version}`);
  }

  config.settings = mergeConfigDefaults(defaults.settings, loaded.settings || {});
  migrateFontToOutfit(config.settings);
  migrateTextSizes(config.settings);
  config.customPresets = loaded.customPresets || [];

  // Playlists used to live at the top level.
  if (loaded.playlists?.length > 0) {
    config.settings.playlists = loaded.playlists;
  } else if (!config.settings.playlists) {
    config.settings.playlists = [];
  }

  config.settings.playlists = ensureItemIds(config.settings.playlists);

  if (!config.settings.securityPin) {
    config.settings.securityPin = defaults.settings.securityPin;
  }

  if (version !== CONFIG_VERSION) saveConfigFile(configPath, config);
  return config;
}

module.exports = { loadConfigFile, saveConfigFile, ensureItemIds, CONFIG_VERSION };
