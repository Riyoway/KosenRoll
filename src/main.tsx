import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './styles.css'
import './motion.css'
import './game-ui.css'
import './school.css'
import './lab.css'
const root = document.getElementById('root')
if (root) createRoot(root).render(<App />)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      console.warn('オフライン用の保存を開始できませんでした。')
    })
  })
}
