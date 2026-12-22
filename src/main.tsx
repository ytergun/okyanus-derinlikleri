import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { CreatureGallery } from './components/CreatureGallery';

const isGallery =
  typeof window !== 'undefined' && window.location.search.includes('galeri');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isGallery ? <CreatureGallery /> : <App />}
  </StrictMode>
);
