import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_BUTTONS,
  applyEditableConfig,
  config,
  getEnvConfig,
  isHttpUrlValue,
  normalizeHexColor,
} from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function configFilePath() {
  const custom = process.env.DASHBOARD_CONFIG_PATH;
  return custom ? path.resolve(custom) : path.join(DATA_DIR, 'dashboard-config.json');
}

export function getEditableConfig() {
  return {
    prefix: config.prefix,
    name: config.name,
    description: config.description,
    activity: config.activity,
    header: config.header || '',
    avatar: config.avatar || '',
    accentColor: config.accentColor,
    website: {
      label: config.website?.label ?? 'Website',
      url: config.website?.url ?? '',
    },
    support: {
      label: config.support?.label ?? 'Support',
      url: config.support?.url ?? '',
    },
    buttons: Object.fromEntries(
      Object.keys(DEFAULT_BUTTONS).map((key) => [key, config.buttons?.[key] ?? DEFAULT_BUTTONS[key]])
    ),
    autoplay: Boolean(config.autoplay),
    defaultVolume: config.defaultVolume,
    playerUpdateMs: config.playerUpdateMs,
  };
}

function checkText(value, label, { min = 1, max }) {
  if (typeof value !== 'string') return { error: `${label} harus berupa teks.` };
  const trimmed = value.trim();
  if (trimmed.length < min) return { error: `${label} tidak boleh kosong.` };
  if (trimmed.length > max) return { error: `${label} maksimal ${max} karakter.` };
  return { value: trimmed };
}

function checkUrl(value, label) {
  if (typeof value !== 'string') return { error: `${label} harus berupa teks URL.` };
  const trimmed = value.trim();
  if (!trimmed) return { value: '' };
  if (!isHttpUrlValue(trimmed)) {
    return { error: `${label} harus URL http:// atau https:// yang valid, atau kosongkan.` };
  }
  return { value: trimmed };
}

export function validateConfigPatch(input, base = getEditableConfig()) {
  if (!isPlainObject(input)) {
    return { ok: false, errors: ['Payload konfigurasi harus berupa object JSON.'] };
  }

  const errors = [];
  const next = structuredClone(base);

  if (Object.hasOwn(input, 'prefix')) {
    const raw = typeof input.prefix === 'string' ? input.prefix.trim() : '';
    if (!raw || raw.length > 5 || /\s/.test(raw)) {
      errors.push('Prefix harus 1-5 karakter tanpa spasi.');
    } else {
      next.prefix = raw;
    }
  }

  const textFields = [
    ['name', 'Nama bot', 100],
    ['description', 'Deskripsi bot', 500],
    ['activity', 'Activity bot', 128],
  ];
  for (const [key, label, max] of textFields) {
    if (!Object.hasOwn(input, key)) continue;
    const result = checkText(input[key], label, { max });
    if (result.error) errors.push(result.error);
    else next[key] = result.value;
  }

  const urlFields = [
    ['header', 'URL header/banner'],
    ['avatar', 'URL avatar'],
  ];
  for (const [key, label] of urlFields) {
    if (!Object.hasOwn(input, key)) continue;
    const result = checkUrl(input[key], label);
    if (result.error) errors.push(result.error);
    else next[key] = result.value;
  }

  if (Object.hasOwn(input, 'accentColor')) {
    const raw = typeof input.accentColor === 'string' ? input.accentColor : '';
    const hex = normalizeHexColor(raw);
    if (!hex) errors.push('Warna aksen harus hex 6 digit, contoh e4addb.');
    else next.accentColor = hex;
  }

  for (const [key, label] of [
    ['website', 'Tombol Website'],
    ['support', 'Tombol Support'],
  ]) {
    if (!Object.hasOwn(input, key)) continue;
    if (!isPlainObject(input[key])) {
      errors.push(`${label} harus berupa object {label, url}.`);
      continue;
    }
    const incoming = input[key];
    const current = next[key];

    const labelValue = Object.hasOwn(incoming, 'label') ? incoming.label : current.label;
    const labelResult = checkText(labelValue, `Label ${label}`, { max: 80 });
    if (labelResult.error) errors.push(labelResult.error);
    else current.label = labelResult.value;

    const urlValue = Object.hasOwn(incoming, 'url') ? incoming.url : current.url;
    const urlResult = checkUrl(urlValue, `URL ${label}`);
    if (urlResult.error) errors.push(urlResult.error);
    else current.url = urlResult.value;
  }

  if (Object.hasOwn(input, 'buttons')) {
    if (!isPlainObject(input.buttons)) {
      errors.push('Player buttons harus berupa object.');
    } else {
      for (const [key, value] of Object.entries(input.buttons)) {
        if (!Object.hasOwn(DEFAULT_BUTTONS, key)) {
          errors.push(`Tombol tidak dikenal: ${key}.`);
          continue;
        }
        const result = checkText(value, `Label tombol ${key}`, { max: 80 });
        if (result.error) errors.push(result.error);
        else next.buttons[key] = result.value;
      }
    }
  }

  if (Object.hasOwn(input, 'autoplay')) {
    if (typeof input.autoplay !== 'boolean') errors.push('Autoplay harus true atau false.');
    else next.autoplay = input.autoplay;
  }

  if (Object.hasOwn(input, 'defaultVolume')) {
    const value = input.defaultVolume;
    if (!Number.isInteger(value) || value < 0 || value > 200) {
      errors.push('Volume default harus bilangan bulat 0-200.');
    } else {
      next.defaultVolume = value;
    }
  }

  if (Object.hasOwn(input, 'playerUpdateMs')) {
    const value = input.playerUpdateMs;
    if (!Number.isInteger(value) || value < 2000 || value > 60000) {
      errors.push('Interval update panel harus bilangan bulat 2000-60000 ms.');
    } else {
      next.playerUpdateMs = value;
    }
  }

  return errors.length ? { ok: false, errors } : { ok: true, value: next };
}

export function loadRuntimeConfig() {
  const file = configFilePath();
  if (!fs.existsSync(file)) return { loaded: false };

  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    const result = validateConfigPatch(parsed, getEnvConfig());
    if (!result.ok) {
      console.warn(`[dashboard-config] file tidak valid: ${result.errors.join('; ')}`);
      return { loaded: false, errors: result.errors };
    }
    applyEditableConfig(result.value);
    console.log(`[dashboard-config] dimuat dari ${file}`);
    return { loaded: true, config: getEditableConfig() };
  } catch (err) {
    console.warn(`[dashboard-config] gagal membaca ${file}: ${err.message}`);
    return { loaded: false, error: err.message };
  }
}

export function saveRuntimeConfig(patch) {
  const validation = validateConfigPatch(patch, getEditableConfig());
  if (!validation.ok) return validation;

  const file = configFilePath();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(validation.value, null, 2)}\n`, 'utf8');
    fs.renameSync(tmp, file);
  } catch (err) {
    return { ok: false, errors: [`Gagal menyimpan konfigurasi: ${err.message}`] };
  }

  applyEditableConfig(validation.value);
  return { ok: true, config: getEditableConfig() };
}

export function resetRuntimeConfig() {
  const file = configFilePath();
  try {
    fs.rmSync(file, { force: true });
  } catch (err) {
    return { ok: false, errors: [`Gagal menghapus konfigurasi tersimpan: ${err.message}`] };
  }
  applyEditableConfig(getEnvConfig());
  return { ok: true, config: getEditableConfig() };
}

export function runtimeConfigLocation() {
  return configFilePath();
}
