import { useEffect, useState } from 'react';
import type { EventStore } from '../data/event-store';
import { resetToSamples } from './reset-to-samples';

async function countEvents(store: EventStore): Promise<number> {
  return (await store.list()).length;
}

export function SeedPanel({ store }: { store: EventStore }) {
  const [count, setCount] = useState<number>();

  useEffect(() => {
    void countEvents(store).then(setCount);
  }, [store]);

  const reset = async () => {
    await resetToSamples(store, new Date());
    setCount(await countEvents(store));
  };

  return (
    <aside>
      <p>Stored events: {count}</p>
      <button type="button" onClick={() => void reset()}>
        Reset to samples
      </button>
    </aside>
  );
}
