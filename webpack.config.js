const path = require('path');
const fs = require('fs');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

// Load .env.local / .env for the local /api/tutor middleware (Vercel injects env vars in production).
for (const file of ['.env.local', '.env']) {
  const p = path.join(__dirname, file);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

module.exports = (env, argv) => {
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
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({ template: './public/index.html', favicon: './public/favicon.svg' }),
      ...(prod ? [new MiniCssExtractPlugin({ filename: 'assets/[name].[contenthash:8].css' })] : []),
    ],
    devtool: prod ? false : 'eval-cheap-module-source-map',
    performance: { hints: false },
    devServer: {
      port: 5173,
      historyApiFallback: true,
      hot: true,
      open: false,
      // Serve the Vercel function locally so the AI tutor works in `npm run dev`.
      setupMiddlewares: (middlewares, devServer) => {
        const load = () => { delete require.cache[require.resolve('./api/tutor.js')]; return require('./api/tutor.js'); };
        devServer.app.get('/api/tutor', (req, res) => load()(req, res));
        devServer.app.post('/api/tutor', (req, res) => {
          const handler = load();
          let raw = '';
          req.on('data', (c) => (raw += c));
          req.on('end', () => {
            try { req.body = JSON.parse(raw || '{}'); } catch { req.body = {}; }
            handler(req, res);
          });
        });
        return middlewares;
      },
    },
  };
};
