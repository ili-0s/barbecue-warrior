import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const virtualId = 'virtual:art-overrides';
const resolvedVirtualId = `\0${virtualId}`;

function assetNames(directory, extension) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(`.${extension}`))
    .map((entry) => entry.name.slice(0, -(extension.length + 1)))
    .sort();
}

function artOverrides() {
  let root = process.cwd();
  let ingredientDirectory;
  let warriorDirectory;
  let backgroundDirectory;
  let propDirectory;
  let uiDirectory;
  let backgroundSvgDirectory;
  const moduleSource = () => {
    const ingredients = JSON.stringify(assetNames(ingredientDirectory, 'png'));
    const warriors = JSON.stringify(assetNames(warriorDirectory, 'png'));
    const backgrounds = JSON.stringify(assetNames(backgroundDirectory, 'png'));
    const ingredientSvgs = JSON.stringify(assetNames(ingredientDirectory, 'svg'));
    const warriorSvgs = JSON.stringify(assetNames(warriorDirectory, 'svg'));
    const propSvgs = JSON.stringify(assetNames(propDirectory, 'svg'));
    const uiSvgs = JSON.stringify(assetNames(uiDirectory, 'svg'));
    const backgroundSvgs = JSON.stringify(assetNames(backgroundSvgDirectory, 'svg'));
    const scenerySvgs = JSON.stringify(assetNames(backgroundDirectory, 'svg'));
    return `export const ingredientPngs = ${ingredients};\nexport const warriorPngs = ${warriors};\nexport const backgroundPngs = ${backgrounds};\nexport const ingredientSvgs = ${ingredientSvgs};\nexport const warriorSvgs = ${warriorSvgs};\nexport const propSvgs = ${propSvgs};\nexport const uiSvgs = ${uiSvgs};\nexport const backgroundSvgs = ${backgroundSvgs};\nexport const scenerySvgs = ${scenerySvgs};`;
  };

  const refresh = (server, file) => {
    const normalized = file.replaceAll('\\', '/');
    const watchedPaths = [ingredientDirectory, warriorDirectory, backgroundDirectory, propDirectory, uiDirectory, backgroundSvgDirectory].map((path) => path.replaceAll('\\', '/'));
    if (!watchedPaths.some((path) => normalized.startsWith(`${path}/`))) return;
    if (!/\.(png|svg)$/i.test(normalized)) return;
    const module = server.moduleGraph.getModuleById(resolvedVirtualId);
    if (module) server.moduleGraph.invalidateModule(module);
    server.ws.send({ type: 'full-reload' });
  };

  return {
    name: 'barbecue-warrior-art-overrides',
    configResolved(config) {
      root = config.root;
      ingredientDirectory = resolve(root, 'public', 'assets', 'ingredients');
      warriorDirectory = resolve(root, 'public', 'assets', 'warriors');
      backgroundDirectory = resolve(root, 'public', 'assets', 'backgrounds');
      propDirectory = resolve(root, 'public', 'assets', 'props');
      uiDirectory = resolve(root, 'public', 'assets', 'ui');
      backgroundSvgDirectory = backgroundDirectory;
    },
    resolveId(id) {
      return id === virtualId ? resolvedVirtualId : null;
    },
    load(id) {
      return id === resolvedVirtualId ? moduleSource() : null;
    },
    configureServer(server) {
      const assetsDirectory = resolve(root, 'public', 'assets');
      server.watcher.add([assetsDirectory, ingredientDirectory, warriorDirectory, backgroundDirectory, propDirectory, uiDirectory]);
      server.watcher.on('add', (file) => refresh(server, file));
      server.watcher.on('unlink', (file) => refresh(server, file));
    },
  };
}

// './' makes the built game work from any folder, including an itch.io upload.
export default defineConfig({
  base: './',
  plugins: [artOverrides()],
});
