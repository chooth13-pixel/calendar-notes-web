import { useEffect, useState } from 'react';
import type { EventStore } from '../data/event-store';
import { resetToSamples } from './reset-to-samples';

async function countEvents(store: EventStore): Promise<number> {
  return (await store.list()).length;
}

const button = `p-2 rounded-full border-2 hover:bg-cyan-600 border-blue-300 hover:border-transparent hover:text-white text-blue-500`;

/**
 * A dev-only panel showing how many events are stored, with a button that resets them to the sample events.
 * @example <SeedPanel store={store} />
 */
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
      <button className={button} type="button" onClick={() => void reset()}>
        Reset to samples
      </button>
    </aside>
  );
}
