import { defineConfig } from '@rspack/cli';
import { DefinePlugin } from '@rspack/core';

export default defineConfig(
  (['text', 'css-style-sheet'] as const).flatMap((exportType) =>
    [false, true].map((concatenateModules) =>
      defineConfig({
        target: 'web',
        mode: 'development',
        devtool: false,
        optimization: {
          concatenateModules,
          minimize: false,
        },
        module: {
          rules: [
            {
              test: /\.css$/,
              type: 'css/module',
              parser: {
                exportType,
              },
              generator: {
                localIdentName: '[local]',
              },
            },
            {
              test: /\.svg$/,
              type: 'asset/resource',
              generator: {
                filename: 'assets/[name][ext]',
              },
            },
            {
              test: /\.js$/,
              type: 'javascript/auto',
            },
          ],
        },
        plugins: [
          new DefinePlugin({
            EXPORT_TYPE: JSON.stringify(exportType),
          }),
        ],
      }),
    ),
  ),
);
