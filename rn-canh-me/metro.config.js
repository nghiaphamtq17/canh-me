const path = require('path');
const exclusionList = require('metro-config/private/defaults/exclusionList').default;
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    blockList: exclusionList([
      new RegExp(`${path.resolve(__dirname, 'nodejs-assets/nodejs-project/node_modules').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\/.*`),
    ]),
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
