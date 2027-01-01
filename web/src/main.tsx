import '@fontsource-variable/manrope'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/noto-sans-sc'
import '@fontsource-variable/noto-serif-sc'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { captureHostKeyFromUrl } from './lib/auth'
import './styles/base.css'
import './styles/landing.css'
import './styles/live.css'
import './styles/teach.css'
import './styles/integration.css'
import './styles/modal.css'

captureHostKeyFromUrl()

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
