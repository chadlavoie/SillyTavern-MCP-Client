import { cards, saveCharacters } from './permissions.js';

export function setupPicker(section: Element, name: string, saved?: string[]) {
  const panel = section.querySelector<HTMLDetailsElement>('.character-access')!;
  const summary = panel.querySelector('summary')!;
  const choices = panel.querySelector('fieldset')!;
  const status = panel.querySelector<HTMLElement>('[role="status"]')!;
  const save = panel.querySelector('button')!;
  if (!Array.isArray(saved)) {
    summary.textContent = 'Character access unavailable. Update the MCP server plugin.';
    choices.disabled = true;
    save.disabled = true;
    return;
  }

  const updateCount = (count: number) => {
    summary.textContent = 'Character access · ' + (count ? count + ' selected' : 'Nobody');
  };
  updateCount(saved.length);
  const byAvatar = new Map(cards().map(card => [card.avatar, card.name]));
  const avatars = [...new Set([...byAvatar.keys(), ...saved])].sort((a, b) => a.localeCompare(b));
  const inputs = avatars.map(avatar => {
    const row = document.createElement('label');
    row.className = 'checkbox_label';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = avatar;
    checkbox.checked = saved.includes(avatar);
    row.append(checkbox, document.createTextNode((byAvatar.get(avatar) ?? 'Missing card') + ' (' + avatar + ')'));
    choices.append(row);
    return checkbox;
  });

  choices.addEventListener('change', () => {
    status.textContent = 'Unsaved changes';
    save.disabled = false;
  });
  save.addEventListener('click', async () => {
    const selected = inputs.filter(box => box.checked).map(box => box.value);
    choices.disabled = save.disabled = true;
    status.textContent = 'Saving…';
    try {
      await saveCharacters(name, selected);
      updateCount(selected.length);
      status.textContent = 'Saved';
    } catch {
      status.textContent = 'Save failed. Check the server plugin and retry.';
      save.disabled = false;
    } finally {
      choices.disabled = false;
    }
  });
}
