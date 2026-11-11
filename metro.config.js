const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Optional local worktree dependency reuse; no dependencies are installed here.
if (process.env.ROUTINE_PREVIEW_NODE_MODULES) {
  const modules = require('fs').realpathSync(process.env.ROUTINE_PREVIEW_NODE_MODULES);
  config.watchFolders = [...(config.watchFolders ?? []), modules];
  config.resolver.nodeModulesPaths = [modules, ...(config.resolver.nodeModulesPaths ?? [])];
}
const previous = config.resolver.blockList;
// PC-only media tools and generated bundles must not enter Metro's module map.
config.resolver.blockList = [...(Array.isArray(previous) ? previous : previous ? [previous] : []), /[/\\]\.expo[/\\](?:audio-tools|ios-preflight|redesign-before-[^/\\\\]+|concept-release-[^/\\]+|deck-release-[^/\\]+|concept-lab-[^/\\]+)[/\\].*/];
module.exports = config;
