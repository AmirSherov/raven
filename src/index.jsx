import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { initAuth } from './store';

initAuth();
createRoot(document.getElementById('root')).render(<App />);
