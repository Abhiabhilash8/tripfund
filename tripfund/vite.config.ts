import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {VitePWA} from 'vite-plugin-pwa'
export default defineConfig({base:'./',plugins:[react(),VitePWA({registerType:'autoUpdate',
manifest:{name:'TripFund',short_name:'TripFund',description:'Offline trip expense manager',theme_color:'#0f766e',background_color:'#0f766e',display:'standalone',orientation:'portrait',start_url:'./',scope:'./',
icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'},{src:'icon-512-maskable.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},
workbox:{globPatterns:['**/*.{js,css,html,png,svg}'],navigateFallback:'index.html'}})]})
