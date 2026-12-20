import { createRoot } from 'react-dom/client';
import App from './App';
import { DialogHost } from './components/Modal';
import './styles.css';
import './study.css';
import './pages/exams/exam.css';
import { initAuth } from './store';

initAuth();
createRoot(document.getElementById('root')).render(<><App /><DialogHost /></>);
