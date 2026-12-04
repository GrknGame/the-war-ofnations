import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installGlobalPerfObservers } from './utils/perfMonitor';

installGlobalPerfObservers();

createRoot(document.getElementById('root')!).render(<App />);
