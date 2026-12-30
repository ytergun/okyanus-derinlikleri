import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
const CreatureGallery = lazy(() => import('./components/CreatureGallery').then(m => ({ default: m.CreatureGallery })));

const isGallery =
  typeof window !== 'undefined' && window.location.search.includes('galeri');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isGallery ? <Suspense fallback={null}><CreatureGallery /></Suspense> : <App />}
  </StrictMode>
);
