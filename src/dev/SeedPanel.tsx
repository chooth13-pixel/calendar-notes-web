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
      <span className="pe-8">Stored events: {count}</span>
      <button
        className={`p-2 rounded-full border-2 hover:bg-orange-600 border-orange-300 hover:border-transparent hover:text-white text-orange-500`}
        type="button"
        onClick={() => void reset()}
      >
        Reset to samples
      </button>
    </aside>
  );
}
