import { createRoot } from 'react-dom/client';
import Host from './Host.jsx';
import { initSmoothScroll } from '../lib/smooth.js';
import '../style.css';

initSmoothScroll();
createRoot(document.getElementById('root')).render(<Host />);
