module.exports = function (api) {
  api.cache(true);

  // Note: nativewind/babel and react-native-reanimated/plugin are temporarily
  // disabled due to SDK 54 / Babel 7.24 compatibility issues.
  // Metro bundler works fine without them for basic functionality.
  // TODO: Re-enable when plugin compatibility is resolved.

  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // TODO: Fix nativewind/babel compatibility
      // 'nativewind/babel',
      // TODO: Fix react-native-reanimated/plugin compatibility
      // 'react-native-reanimated/plugin',
    ],
  };
};
