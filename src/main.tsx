import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { requestPersistentStorage } from './data/persistent-storage';

const root = document.getElementById('root');
if (!root) {
  throw new Error('The #root element is missing from index.html');
}

requestPersistentStorage().then((storage) => {
  console.info(`Storage: ${storage}`);
});

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
