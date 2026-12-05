// Keep Metro out of the backend folder: server code and its secrets are never bundled into the app.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const serverDir = path.resolve(__dirname, 'server').replace(/[/\\]/g, '[/\\\\]');
config.resolver.blockList = [new RegExp(`^${serverDir}[/\\\\].*`)];

module.exports = config;
