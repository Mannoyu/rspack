import { defineConfig } from '@rspack/cli';

export default defineConfig({
  target: 'node',
  mode: 'production',
  devtool: false,
  output: {
    environment: {
      computedProperty: false,
    },
  },
  optimization: {
    concatenateModules: false,
    minimize: false,
    mangleExports: false,
  },
  module: {
    rules: [
      {
        test: /(style|cycle)\.module\.css$/,
        type: 'css/auto',
        parser: {
          namedExports: false,
        },
        generator: {
          exportsOnly: true,
          esModule: true,
          localIdentName: '[name]_[local]',
        },
      },
      {
        test: /text\.module\.css$/,
        type: 'css/module',
        parser: {
          exportType: 'text',
        },
        generator: {
          esModule: true,
          localIdentName: '[name]_[local]',
        },
      },
    ],
  },
});
