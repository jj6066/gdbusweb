import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
export default defineConfig({root:'admin',cacheDir:fileURLToPath(new URL('./node_modules/.vite-admin', import.meta.url)),plugins:[react()],server:{host:'127.0.0.1',port:5172,strictPort:true,allowedHosts:['wenzao1'],proxy:{'/api':'http://127.0.0.1:5171'}},build:{outDir:'../dist-admin',emptyOutDir:true}});
