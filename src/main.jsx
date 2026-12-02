import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { Navigation } from './navigation.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(<Navigation><App /></Navigation>)
