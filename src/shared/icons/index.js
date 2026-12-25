import icons from 'virtual:todoly-icons';

/** Free Iconsax linear icons, embedded as part of the app's source bundle. */
export function icon(name) {
  if (!icons[name]) throw new Error(`Unknown Iconsax icon: ${name}`);
  return icons[name];
}

export function renderIcons(html) {
  return html.replace(/\{\{icon:([a-z0-9-]+)\}\}/g, (_, name) => icon(name));
}
