// electron-builder config for the desktop app. The game's name comes from shared/src/brand.json.
// Build: npm run dist:win (from the repo root). Output: <repo>/release/
const { name, tagline } = require('../shared/src/brand.json');

module.exports = {
  appId: 'gg.fate.desktop', // stays through renames: Windows sees one app
  productName: name,
  copyright: `Copyright © 2026 ${name}`,
  extraMetadata: { productName: name, description: `${name}. ${tagline}`, author: name },
  electronVersion: '45.8.2',
  directories: { output: '../../release', buildResources: 'build' },
  // The Electron app itself is just the bundled main process; the game server and
  // the web client travel as plain resources next to it.
  files: ['package.json', 'dist/main.cjs', 'dist/preload.cjs'],
  extraResources: [
    { from: 'dist/server', to: 'server', filter: ['fate-server.mjs', '*.LEGAL.txt'] },
    { from: '../client/dist', to: 'client', filter: ['**/*', '!**/*.map'] },
    { from: 'build/icon.png', to: 'icon.png' },
  ],
  asar: true,
  publish: [], // no auto-update feed yet; artifacts are distributed by hand
  npmRebuild: false,
  nodeGypRebuild: false,
  buildDependenciesFromSource: false,
  win: {
    icon: 'build/icon.ico',
    executableName: name,
    artifactName: `${name}-\${version}-win-x64.\${ext}`,
    target: ['nsis', 'portable', 'zip'].map((target) => ({ target, arch: ['x64'] })),
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: name,
    artifactName: `${name}-Setup-\${version}-x64.\${ext}`,
    installerIcon: 'build/icon.ico',
    uninstallerIcon: 'build/icon.ico',
    deleteAppDataOnUninstall: false,
  },
  portable: { artifactName: `${name}-\${version}-portable-x64.\${ext}` },
  linux: { icon: 'build/icon.png', executableName: name.toLowerCase(), category: 'Game', target: [{ target: 'dir', arch: ['x64'] }] },
};
