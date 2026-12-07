import {createRoot} from 'react-dom/client'
import './index.css'
import App from './App'
import {registerSW} from 'virtual:pwa-register'
registerSW({immediate:true})
navigator.storage?.persist?.()
createRoot(document.getElementById('root')!).render(<App/>)
