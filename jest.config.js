/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Tamagui's native build also loads .mjs files, which the preset doesn't transform.
  transform: { '\\.mjs$': 'babel-jest' },
  // The jest-expo defaults plus Tamagui, which ships untranspiled ES modules.
  transformIgnorePatterns: [
    '/node_modules/(?!(tamagui|@tamagui|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|standard-navigation))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
};
