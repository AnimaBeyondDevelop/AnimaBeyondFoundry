import { renderTemplates } from '../renderTemplates';
import { Templates } from '../constants';

/**
 * @param {{ title?: string, content: string, placeholder?: string, resolveOnClose?: boolean }} params
 *   `resolveOnClose`: closing the window (X) resolves with `undefined` instead of leaving
 *   the promise pending forever.
 */
export const openSimpleInputDialog = async ({
  title = '',
  content,
  placeholder = '',
  resolveOnClose = false
}) => {
  const referencedGame = game;

  const [dialogHTML, iconHTML] = await renderTemplates(
    {
      name: Templates.Dialog.ModDialog,
      context: {
        content,
        placeholder
      }
    },
    {
      name: Templates.Dialog.Icons.Accept
    }
  );

  return new Promise(resolve => {
    let settled = false;
    new Dialog({
      title: title ? title : referencedGame.i18n.localize('dialogs.title'),
      content: dialogHTML,
      buttons: {
        submit: {
          icon: iconHTML,
          label: referencedGame.i18n.localize('dialogs.continue'),
          callback: html => {
            const results = new FormDataExtended(html.find('form')[0], {}).object;
            settled = true;
            resolve(results['dialog-input']);
          }
        }
      },
      default: 'submit',
      render: () => $('#dialog-input').focus(),
      close: () => {
        if (resolveOnClose && !settled) {
          settled = true;
          resolve(undefined);
        }
      }
    }).render(true);
  });
};

// Open the mod Dialog window. It returns resolver(html), which in turn returns the modifier
export const openModDialog = async ({ title = '', resolveOnClose = false } = {}) => {
  const referencedGame = game;

  return openSimpleInputDialog({
    title,
    content: referencedGame.i18n.localize('dialogs.mod.content'),
    placeholder: '0',
    resolveOnClose
  });
};
