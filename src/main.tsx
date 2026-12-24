import './index.css';
import { requestPersistentStorage } from './data/persistent-storage';
import { startApp } from './start-app';

const root = document.getElementById('root');
if (!root) {
  throw new Error('The #root element is missing from index.html');
}

requestPersistentStorage().then((storage) => {
  console.info(`Storage: ${storage}`);
});

if (import.meta.env.DEV) {
  void import('./dev/mount-seed-panel').then(({ mountSeedPanel }) =>
    mountSeedPanel(),
  );
}

await startApp(root);
