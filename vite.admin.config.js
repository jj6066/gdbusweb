import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({root:'admin',cacheDir:'node_modules/.vite-admin',plugins:[react()],server:{host:'0.0.0.0',port:5172,strictPort:true,proxy:{'/api':'http://127.0.0.1:5171'}},build:{outDir:'../dist-admin',emptyOutDir:true}});
