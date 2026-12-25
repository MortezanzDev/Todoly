import { defineConfig } from 'vite';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Embed only the requested free linear Iconsax icons; no runtime CDN or loose assets.
function iconsaxLinear() {
  const virtualId = 'virtual:todoly-icons';
  const resolvedId = '\0' + virtualId;
  const names = ['home','task-square','calendar','repeat-arrow','timer','activity','flag','note-text','trash','setting-2','edit','menu','search-normal','add','tick-circle','star','sun','moon','monitor','arrow-right-02','arrow-left-02','arrow-down-02','flash','category','document-copy','refresh-circle','warning-2','danger','info-circle'];
  return {
    name: 'todoly-iconsax-linear',
    resolveId(id) { if (id === virtualId) return resolvedId; },
    load(id) {
      if (id !== resolvedId) return;
      const require = createRequire(import.meta.url);
      const dir = dirname(require.resolve('iconsax'));
      const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
      const icons = Object.fromEntries(names.map(name => {
        const entry = manifest[name];
        if (!entry || !entry.styles.includes('linear')) throw new Error(`Missing Iconsax linear icon: ${name}`);
        const data = JSON.parse(readFileSync(join(dir, 'data', `${entry.category}.json`), 'utf8'));
        const source = data[name]?.linear;
        if (!source) throw new Error(`Missing Iconsax SVG: ${name}`);
        const svg = source.replace(/(stroke|fill)="(?!none)[^"]*"/g, '$1="currentColor"')
          .replace('<svg ', `<svg aria-hidden="true" focusable="false" data-icon="${name}" `);
        return [name, svg];
      }));
      return `export default ${JSON.stringify(icons)};`;
    }
  };
}
export default defineConfig({ plugins: [iconsaxLinear()] });
