import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react({
      // 让 Vite 使用我们自己的 jsx-runtime，而不是 React 官方的
      jsxRuntime: 'classic',
      jsxImportSource: undefined,
    }),
  ],
  esbuild: {
    // 告诉 esbuild 用我们自己的 createElement 编译 JSX
    jsxFactory: 'MiniReact.createElement',
    jsxFragment: 'MiniReact.Fragment',
  },
});
