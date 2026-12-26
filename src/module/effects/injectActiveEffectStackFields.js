import { Templates } from '../utils/constants.js';
import { readEffectStackConfig, StackOverflowModes } from './effectStacks.js';

/**
 * Inject the accumulation fieldset into Foundry's ActiveEffectConfig (Details tab).
 * Called from `renderActiveEffectConfig`.
 *
 * @param {Application} app
 * @param {HTMLElement|JQuery} html
 */
export async function injectActiveEffectStackFields(app, html) {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector('.animabf-effect-stack-fields')) return;

  const form = root.querySelector('form') ?? root;
  const details =
    form.querySelector('[data-application-part="details"]') ||
    form.querySelector('.tab[data-tab="details"]') ||
    form.querySelector('[data-tab="details"]') ||
    form;

  const config = readEffectStackConfig(app.document?.flags);
  const modes = {
    [StackOverflowModes.SKIP]: 'anima.ui.effects.stack.overflow.skip',
    [StackOverflowModes.REPLACE_OLDEST]: 'anima.ui.effects.stack.overflow.replaceOldest',
    [StackOverflowModes.KEEP_HIGHEST]: 'anima.ui.effects.stack.overflow.keepHighest'
  };
  const overflowOptions = Object.entries(modes).map(([key, label]) => ({
    key,
    label,
    selected: key === config.stackOverflow
  }));

  const render = foundry.applications?.handlebars?.renderTemplate ?? renderTemplate;
  const block = await render(Templates.Dialog.ActiveEffectStackFields, {
    maxStacks: config.maxStacks,
    stackOverflow: config.stackOverflow,
    stackKey: config.stackKey,
    overflowOptions
  });

  const wrap = document.createElement('div');
  wrap.innerHTML = block;
  const fieldset = wrap.firstElementChild;
  if (!fieldset) return;
  details.appendChild(fieldset);

  const input = fieldset.querySelector('.animabf-max-stacks-input');
  const overflowRow = fieldset.querySelector('.animabf-stack-overflow-row');
  if (input && overflowRow) {
    const sync = () => {
      overflowRow.hidden = !(Number(input.value) > 0);
    };
    input.addEventListener('input', sync);
    input.addEventListener('change', sync);
    sync();
  }
}
