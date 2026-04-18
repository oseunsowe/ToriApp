const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Support monorepo package resolution
config.resolver.nodeModulesPaths = [
  require('path').resolve(__dirname, 'node_modules'),
  require('path').resolve(__dirname, '../../node_modules'),
];

config.watchFolders = [
  require('path').resolve(__dirname, '../../packages/shared'),
  require('path').resolve(__dirname, '../../packages/ui'),
  require('path').resolve(__dirname, '../../packages/crypto'),
];

// Get server host from env var, or auto-detect LAN IP
let serverHost = process.env.REACT_NATIVE_PACKAGER_HOSTNAME;
if (!serverHost) {
  const os = require('os');
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      // Skip internal and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal && iface.address !== '127.0.0.1') {
        serverHost = iface.address;
        break;
      }
    }
    if (serverHost) break;
  }
}
serverHost = serverHost || 'localhost';
console.log(`[Metro] Using host: ${serverHost}`);

config.server = {
  ...config.server,
  rewriteRequestUrl: (url) => {
    return url.replace(/^http:\/\/[^:]+:/, `http://${serverHost}:`);
  },
};

module.exports = withNativeWind(config, { input: './global.css' });
