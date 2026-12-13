import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import * as bank from './data/bank';

if (process.env.NODE_ENV !== 'production') window.__bank = bank; // dev-only: inspect questions from the console

createRoot(document.getElementById('root')).render(<App />);
