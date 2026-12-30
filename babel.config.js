module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Bundles the SQL files that drizzle-kit generates as strings.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
