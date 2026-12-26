import { openSimpleInputDialog } from '../../../utils/dialogs/openSimpleInputDialog.js';
import {
  canUserModifyCustomAttribute,
  isCustomAttributeLocked
} from '../customAttributeLock.js';

const TYPE_MARKER = '{"type":"CustomAttribute"}';

function toTypedNode(raw, fallbackKey) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const system = src.system && typeof src.system === 'object' ? src.system : {};

  const dataType =
    src.dataType ??
    src.tipo ??
    system.dataType?.value ??
    system.tipo?.value ??
    'number';

  const numberDataRaw = src.numberData ?? system.numberData?.value ?? 0;
  const numberData = Number(numberDataRaw);

  return {
    __type: TYPE_MARKER,
    key: String(src.key ?? fallbackKey),
    dataType: ['string', 'bool', 'number'].includes(String(dataType))
      ? String(dataType)
      : 'number',
    stringData: String(src.stringData ?? system.stringData?.value ?? ''),
    boolData:
      src.boolData ?? system.boolData?.value ?? false
        ? true
        : false,
    numberData: Number.isFinite(numberData) ? numberData : 0,
    locked: isCustomAttributeLocked(src)
  };
}

function normalizeCustomAttributes(raw) {
  if (Array.isArray(raw)) {
    const out = {};

    for (const entry of raw) {
      const preferredName = String(entry?.name ?? '').trim();
      const key = uniqueKey(out, sanitizeKey(preferredName || 'customAttribute'));
      out[key] = toTypedNode(entry, key);
    }

    return out;
  }

  if (!raw || typeof raw !== 'object') return {};

  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    out[key] = toTypedNode(value, key);
  }

  return out;
}

function sanitizeKey(name) {
  const normalized = String(name ?? '')
    .trim()
    .replaceAll('.', '_');

  return normalized || 'customAttribute';
}

function uniqueKey(map, baseKey) {
  let candidate = baseKey;
  let i = 2;

  while (Object.prototype.hasOwnProperty.call(map, candidate)) {
    candidate = `${baseKey}_${i}`;
    i += 1;
  }

  return candidate;
}

export async function addCustomAttribute(sheet) {
  const name = await openSimpleInputDialog({
    content: game.i18n.localize('dialogs.items.customAttribute.content')
  });

  const cleanName = String(name ?? '').trim();
  if (!cleanName) return;

  const existing = normalizeCustomAttributes(sheet.actor.system.effects?.customAttributes);
  const key = uniqueKey(existing, sanitizeKey(cleanName));

  existing[key] = {
    __type: TYPE_MARKER,
    key,
    dataType: 'number',
    stringData: '',
    boolData: false,
    numberData: 0,
    locked: false
  };

  await sheet.actor.update({ 'system.effects.customAttributes': existing });
}

addCustomAttribute.action = 'add-custom-attribute';

const CUSTOM_ATTRIBUTE_PATH_PREFIX = 'system.effects.customAttributes.';

function customAttributeKeyFromPath(path) {
  const normalized = String(path ?? '');
  if (!normalized.startsWith(CUSTOM_ATTRIBUTE_PATH_PREFIX)) return '';
  return normalized.slice(CUSTOM_ATTRIBUTE_PATH_PREFIX.length);
}

export async function deleteCustomAttribute(sheet, eventOrTarget) {
  eventOrTarget?.preventDefault?.();
  eventOrTarget?.stopPropagation?.();

  const actor = sheet?.actor;
  if (!actor) return;

  const el = eventOrTarget?.currentTarget ?? eventOrTarget;
  const key =
    String(el?.dataset?.customAttributeKey ?? '').trim() ||
    customAttributeKeyFromPath(el?.dataset?.path);
  if (!key) return;

  if (!canUserModifyCustomAttribute(actor.system?.effects?.customAttributes?.[key], game.user)) {
    ui.notifications?.warn(game.i18n.localize('anima.ui.effects.customAttributes.locked.warn'));
    return;
  }

  await sheet?._flushPendingSheetUpdatesImmediately?.();

  await actor.update(
      {
        [`system.effects.customAttributes.${key}`]: null
      },
      {
        unset: true
      }
  );

  sheet.render?.(false);
}

