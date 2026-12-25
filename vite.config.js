import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const virtualId = 'virtual:art-overrides';
const resolvedVirtualId = `\0${virtualId}`;

function pngNames(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.png'))
    .map((entry) => entry.name.slice(0, -4))
    .sort();
}

function artOverrides() {
  let root = process.cwd();
  let ingredientDirectory;
  let backgroundDirectory;
  const moduleSource = () => {
    const ingredients = JSON.stringify(pngNames(ingredientDirectory));
    const backgrounds = JSON.stringify(pngNames(backgroundDirectory));
    return `export const ingredientPngs = ${ingredients};\nexport const backgroundPngs = ${backgrounds};`;
  };

  const refresh = (server, file) => {
    const normalized = file.replaceAll('\\', '/');
    const ingredientPath = ingredientDirectory.replaceAll('\\', '/');
    const backgroundPath = backgroundDirectory.replaceAll('\\', '/');
    if (!normalized.startsWith(`${ingredientPath}/`) && !normalized.startsWith(`${backgroundPath}/`)) return;
    if (!normalized.toLowerCase().endsWith('.png')) return;
    const module = server.moduleGraph.getModuleById(resolvedVirtualId);
    if (module) server.moduleGraph.invalidateModule(module);
    server.ws.send({ type: 'full-reload' });
  };

  return {
    name: 'barbecue-warrior-art-overrides',
    configResolved(config) {
      root = config.root;
      ingredientDirectory = resolve(root, 'public', 'assets', 'ingredients');
      backgroundDirectory = resolve(root, 'public', 'assets', 'backgrounds');
    },
    resolveId(id) {
      return id === virtualId ? resolvedVirtualId : null;
    },
    load(id) {
      return id === resolvedVirtualId ? moduleSource() : null;
    },
    configureServer(server) {
      const assetsDirectory = resolve(root, 'public', 'assets');
      server.watcher.add([assetsDirectory, ingredientDirectory, backgroundDirectory]);
      server.watcher.on('add', (file) => refresh(server, file));
      server.watcher.on('unlink', (file) => refresh(server, file));
    },
  };
}

// './' makes the built game work from any folder, including an itch.io upload.
export default { base: './', plugins: [artOverrides()] };
