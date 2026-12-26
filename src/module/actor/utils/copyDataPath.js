/**
 * Context-menu "Copy path": the dotted path of a calculated value.
 * Hand-edited fields are omitted so an Active Effect is not aimed at a value
 * the user also types.
 */

const DYNAMIC_PATH = /^system\.dynamic\.[^.]+\.([^.]+)\.(.+)$/;
const CONTROL_SELECTOR =
  'input[name], select[name], textarea[name], input[data-path], select[data-path], textarea[data-path]';

let lastContextTarget = null;
let openMenu = null;

/**
 * @param {object|null|undefined} object
 * @param {string} path
 * @returns {unknown}
 */
export function getPath(object, path) {
  if (object == null || path == null || path === '') return undefined;

  let current = object;
  for (const part of String(path).split('.')) {
    if (
      current == null ||
      (typeof current !== 'object' && typeof current !== 'function')
    ) {
      return undefined;
    }
    current = current[part];
  }
  return current;
}

/**
 * Path to copy for a value that already exists on `root`.
 * An object with `final` yields `path.final.value` when final stores `{ value }`.
 * @param {string} boundPath
 * @param {object|null|undefined} root
 * @returns {string|null}
 */
export function copyPathForBoundPath(boundPath, root) {
  if (!boundPath || root == null) return null;

  const value = getPath(root, boundPath);
  if (value === undefined) return null;

  if (value !== null && typeof value === 'object' && hasOwn(value, 'final')) {
    const finalValue = value.final;
    if (finalValue === undefined) return boundPath;

    if (
      finalValue !== null &&
      typeof finalValue === 'object' &&
      hasOwn(finalValue, 'value')
    ) {
      return `${boundPath}.final.value`;
    }
    return `${boundPath}.final`;
  }

  return boundPath;
}

/**
 * @param {EventTarget|null|undefined} target
 * @param {{ signal?: 'class'|'attribute' }} [options]
 *   `class` (sheets): the template class `disabled`, or a readonly attribute.
 *   `attribute` (type editor): the disabled/readOnly property, because that form
 *   stays editable and only calculated fields are marked.
 * @returns {string|{ path: string, requireFinal: true }|null}
 */
export function boundPathFromClick(target, { signal = 'class' } = {}) {
  const element = elementFromTarget(target);
  if (!element?.closest) return null;

  const control = element.closest(CONTROL_SELECTOR);
  if (control && isDataControl(control)) {
    if (!isCalculatedControl(control, signal)) return null;
    return controlBoundPath(control);
  }

  let node = element;
  while (node) {
    const controls = namedControls(node);
    if (controls.length === 1) {
      if (!isCalculatedControl(controls[0], signal)) return null;
      return controlBoundPath(controls[0]);
    }
    if (controls.length > 1) {
      const fromGroup = calculatedPathInGroup(controls, signal);
      if (fromGroup) return fromGroup;
      break;
    }
    node = node.parentElement;
  }

  const row = element.closest('[data-path]');
  const dataPath = row?.dataset?.path || row?.getAttribute?.('data-path') || '';
  if (!dataPath) return null;
  return { path: dataPath, requireFinal: true };
}

/**
 * Move a `system.dynamic.<bucket>.<id>.<rest>` sheet name onto the real document.
 * Embedded items keep `rest` on the item. Internal items become
 * `system.<fieldPath>.<index>.<rest>` on the actor.
 * @param {string} path
 * @param {{
 *   root: object,
 *   getEmbedded?: (id: string) => object|null|undefined,
 *   internalConfigs?: { isInternal?: boolean, fieldPath?: string[] }[]
 * }} context
 * @returns {{ root: object, path: string }|null}
 */
export function locateBoundDocument(path, context) {
  const match = String(path).match(DYNAMIC_PATH);
  if (!match) return { root: context.root, path };

  const [, itemId, rest] = match;
  let embedded = null;
  try {
    embedded = context.getEmbedded?.(itemId) ?? null;
  } catch {
    embedded = null;
  }
  if (embedded) return { root: embedded, path: rest };

  const prefix = internalItemPrefix(context.root, itemId, context.internalConfigs);
  if (!prefix) return null;
  return { root: context.root, path: `${prefix}.${rest}` };
}

/**
 * @param {EventTarget|null|undefined} target
 * @param {{
 *   root: object,
 *   signal?: 'class'|'attribute',
 *   pathPrefix?: string,
 *   getEmbedded?: (id: string) => object|null|undefined,
 *   internalConfigs?: { isInternal?: boolean, fieldPath?: string[] }[]
 * }} context
 * @returns {string|null}
 */
export function resolveCopyPath(target, context) {
  const bound = boundPathFromClick(target, { signal: context.signal });
  if (!bound || context.root == null) return null;

  if (typeof bound === 'object') {
    const value = getPath(context.root, bound.path);
    if (
      !value ||
      typeof value !== 'object' ||
      !hasOwn(value, 'final') ||
      value.final === undefined
    ) {
      return null;
    }
    return copyPathForBoundPath(bound.path, context.root);
  }

  const fullPath = applyPrefix(bound, context.pathPrefix);
  const located = locateBoundDocument(fullPath, context);
  if (!located) return null;
  return copyPathForBoundPath(located.path, located.root);
}

/**
 * @param {HTMLElement|JQuery} html
 * @param {{
 *   resolve: (target: EventTarget|null) => string|null,
 *   ownedSelectors?: string[]
 * }} options
 */
export function attachCopyPathMenu(html, { resolve, ownedSelectors = [] }) {
  const root = rootElement(html);
  if (!root || root.dataset.abfCopyPathAttached === '1') return;
  root.dataset.abfCopyPathAttached = '1';

  root.addEventListener(
    'contextmenu',
    event => {
      lastContextTarget = event.target;
      const insideOwned = ownedSelectors.some(selector => {
        if (!selector) return false;
        try {
          return !!event.target?.closest?.(selector);
        } catch {
          return false;
        }
      });
      if (insideOwned) return;

      const path = resolve(event.target);
      if (!path) return;

      event.preventDefault();
      event.stopPropagation();
      openCopyMenu(event, path);
    },
    true
  );
}

/**
 * Entry for a Foundry ContextMenu that already owns the row.
 * Uses the target captured by {@link attachCopyPathMenu}.
 * @param {(target: EventTarget|null) => string|null} resolve
 */
export function copyPathMenuItem(resolve) {
  const label =
    globalThis.game?.i18n?.localize?.('contextualMenu.common.options.copyPath') ||
    'Copy path';

  return {
    name: label,
    icon: '<i class="fas fa-copy"></i>',
    condition: menuTarget => !!resolve(clickTarget(menuTarget)),
    callback: menuTarget => {
      const path = resolve(clickTarget(menuTarget));
      if (path) void copyPathToClipboard(path);
    }
  };
}

/**
 * @param {string} path
 * @returns {Promise<boolean>}
 */
export async function copyPathToClipboard(path) {
  let copied = false;

  try {
    if (globalThis.navigator?.clipboard?.writeText) {
      await globalThis.navigator.clipboard.writeText(path);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied) copied = copyWithTextarea(path);

  if (copied) {
    const message =
      globalThis.game?.i18n?.format?.('contextualMenu.common.options.copyPathCopied', {
        path
      }) ?? path;
    globalThis.ui?.notifications?.info?.(message);
  }

  return copied;
}

/**
 * @param {object|null|undefined} actor
 * @param {string} itemId
 * @param {{ isInternal?: boolean, fieldPath?: string[] }[]|undefined} configs
 * @returns {string|null}
 */
export function internalItemPrefix(actor, itemId, configs) {
  const system = actor?.system;
  if (!system || !itemId || !Array.isArray(configs)) return null;

  for (const config of configs) {
    if (
      !config?.isInternal ||
      !Array.isArray(config.fieldPath) ||
      !config.fieldPath.length
    ) {
      continue;
    }

    let items = system;
    for (const key of config.fieldPath) {
      items = items?.[key];
    }
    if (!Array.isArray(items)) continue;

    const index = items.findIndex(item => item && item._id === itemId);
    if (index === -1) continue;
    return `system.${config.fieldPath.join('.')}.${index}`;
  }

  return null;
}

function applyPrefix(path, prefix) {
  if (!prefix) return path;
  if (path === prefix || path.startsWith(`${prefix}.`)) return path;
  return `${prefix}.${path}`;
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function elementFromTarget(target) {
  if (!target) return null;
  if (target.nodeType === 3) return target.parentElement ?? null;
  return target;
}

function controlBoundPath(control) {
  return (
    control?.dataset?.path ||
    control?.getAttribute?.('data-path') ||
    control?.name ||
    null
  );
}

function isDataControl(control) {
  const type = String(control.getAttribute?.('type') || control.type || '').toLowerCase();
  if (type === 'hidden' || type === 'button' || type === 'submit' || type === 'image') {
    return false;
  }
  return !!controlBoundPath(control);
}

function namedControls(element) {
  if (!element?.querySelectorAll) return [];
  return [...element.querySelectorAll(CONTROL_SELECTOR)].filter(isDataControl);
}

/**
 * Label or padding of a multi-input stat: the calculated `.final.value` when the
 * group has one, otherwise the only calculated control. A click on a specific
 * control is handled before this.
 * @param {Element[]} controls
 * @param {'class'|'attribute'} signal
 * @returns {string|null}
 */
function calculatedPathInGroup(controls, signal) {
  const calculated = controls.filter(control => isCalculatedControl(control, signal));
  const finals = calculated.filter(control =>
    String(controlBoundPath(control) || '').endsWith('.final.value')
  );
  if (finals.length === 1) return controlBoundPath(finals[0]);
  if (calculated.length === 1) return controlBoundPath(calculated[0]);
  return null;
}

function isCalculatedControl(control, signal) {
  if (signal === 'attribute') {
    return control.disabled === true || control.readOnly === true;
  }
  return (
    control.classList?.contains('disabled') === true ||
    control.hasAttribute?.('readonly') === true
  );
}

function rootElement(html) {
  if (!html) return null;
  if (html instanceof HTMLElement) return html;
  return html[0] instanceof HTMLElement ? html[0] : null;
}

function clickTarget(menuTarget) {
  const row = menuTarget instanceof HTMLElement ? menuTarget : menuTarget?.[0];
  if (lastContextTarget && row?.contains?.(lastContextTarget)) return lastContextTarget;
  if (lastContextTarget && !row) return lastContextTarget;
  return row ?? null;
}

function closeCopyMenu() {
  openMenu?.cleanup?.();
  openMenu?.nav?.remove();
  openMenu = null;
}

function openCopyMenu(event, path) {
  closeCopyMenu();

  const nav = document.createElement('nav');
  nav.id = 'context-menu';
  nav.className = 'abf-copy-path-menu';

  const list = document.createElement('ol');
  list.className = 'context-items';

  const item = document.createElement('li');
  item.className = 'context-item';

  const icon = document.createElement('i');
  icon.className = 'fas fa-copy';

  const label = document.createElement('span');
  label.textContent =
    globalThis.game?.i18n?.localize?.('contextualMenu.common.options.copyPath') ||
    'Copy path';

  item.append(icon, label);
  list.append(item);
  nav.append(list);
  document.body.append(nav);

  const pad = 2;
  const width = nav.offsetWidth;
  const height = nav.offsetHeight;
  const left = Math.max(pad, Math.min(event.clientX, window.innerWidth - width - pad));
  const top = Math.max(pad, Math.min(event.clientY, window.innerHeight - height - pad));
  nav.style.position = 'fixed';
  nav.style.left = `${left}px`;
  nav.style.top = `${top}px`;
  nav.style.zIndex = '10001';

  const onPointer = pointerEvent => {
    if (nav.contains(pointerEvent.target)) return;
    closeCopyMenu();
  };
  const onKey = keyEvent => {
    if (keyEvent.key === 'Escape') closeCopyMenu();
  };

  item.addEventListener('click', clickEvent => {
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    closeCopyMenu();
    void copyPathToClipboard(path);
  });

  setTimeout(() => {
    document.addEventListener('mousedown', onPointer, true);
    document.addEventListener('contextmenu', onPointer, true);
    document.addEventListener('keydown', onKey, true);
  }, 0);

  openMenu = {
    nav,
    cleanup: () => {
      document.removeEventListener('mousedown', onPointer, true);
      document.removeEventListener('contextmenu', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
    }
  };
}

function copyWithTextarea(path) {
  try {
    const area = document.createElement('textarea');
    area.value = path;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
