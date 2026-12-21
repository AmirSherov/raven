import { createRoot } from 'react-dom/client';
import './components/Install';
import App from './App';
import { DialogHost } from './components/Modal';
import './styles.css';
import './study.css';
import './insights.css';
import './pages/exams/exam.css';
import { initAuth } from './store';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(console.warn);
}
initAuth();
createRoot(document.getElementById('root')).render(<><App /><DialogHost /></>);
