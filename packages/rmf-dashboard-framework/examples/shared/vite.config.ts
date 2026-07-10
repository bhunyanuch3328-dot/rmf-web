import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { defineConfig } from 'vite';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname, '../demo'),
  publicDir: path.resolve(__dirname, 'public'),
  server: {
    host: '0.0.0.0',
    port: 5000,
  },
  preview: {
    host: '0.0.0.0',
    port: 5000,
  },
  resolve: {
    // Force both react-router and react-router-dom to use the same react-router
    // instance so their RouterContext objects match. Without this, pnpm installs
    // react-router@6.30.3 (top-level) and react-router@6.24.1 (peer of
    // react-router-dom@6.24.1), and BrowserRouter/useNavigate end up with
    // different contexts → "useNavigate outside Router" crash.
    alias: {
      'react-router': path.resolve(
        __dirname,
        '../../../../node_modules/.pnpm/react-router-dom@6.24.1_react-dom@18.3.1_react@18.3.1__react@18.3.1/node_modules/react-router',
      ),
    },
  },
});
