const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = (env, argv) => {
  const MinimizerPlugin = require('minimizer-webpack-plugin');
  const prod = argv.mode === 'production';
  return {
    entry: './src/index.jsx',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: prod ? 'assets/[name].[contenthash:8].js' : 'assets/[name].js',
      assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
      publicPath: '/',
      clean: true,
    },
    resolve: { extensions: ['.js', '.jsx'] },
    module: {
      rules: [
        { test: /\.jsx?$/, exclude: /node_modules/, use: 'babel-loader' },
        { test: /\.css$/, use: [prod ? MiniCssExtractPlugin.loader : 'style-loader', 'css-loader'] },
        { test: /\.(png|jpe?g|gif|svg|webp)$/i, type: 'asset/resource' },
        { test: /\.(woff2?|ttf|eot)$/i, type: 'asset/resource' },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({ template: './public/index.html', favicon: './public/favicon.svg' }),
      ...(prod ? [new MiniCssExtractPlugin({ filename: 'assets/[name].[contenthash:8].css' })] : []),
    ],
    devtool: prod ? false : 'eval-cheap-module-source-map',
    optimization: { minimizer: [new MinimizerPlugin({ minimizerOptions: { compress: { drop_debugger: false } } })] },
    performance: { hints: false },
    devServer: {
      port: 5173,
      historyApiFallback: true,
      hot: true,
      open: false,
      // API + uploaded avatars come from the FastAPI backend (`uvicorn app.main:app --port 8000` in /backend).
      proxy: [{ context: ['/api', '/media'], target: process.env.API_URL || 'http://127.0.0.1:8000', changeOrigin: true, ws: true }],
    },
  };
};
