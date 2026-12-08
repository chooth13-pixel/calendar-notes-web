import { useWeekEventsFor } from '../hooks/use-week-events';
import { format, parseISO } from 'date-fns';
import { EventCard } from './EventCard';
import { today } from '../dates/today';

export const WeekView = ({ date }: { date: string }) => {
  const { data: weekEvents = {} } = useWeekEventsFor(date);
  return (
    <div className="flex flex-1 overflow-x-auto">
      <div className="grid min-w-[56rem] flex-1 grid-cols-7 gap-2">
        {Object.entries(weekEvents).map(([day, events]) => (
          <section
            key={day}
            className="min-w-0 rounded aria-[current=date]:bg-slate-50 opacity-75"
            aria-labelledby={day}
            aria-current={day === today() ? 'date' : undefined}
          >
            <h2
              id={day}
              className={`font-serif font-medium text-lg p-2 flex justify-center text-orange-800`}
            >
              {format(parseISO(day), 'EEE d MMM')}
            </h2>
            <ul className="flex flex-col gap-2">
              {events.map((event) => (
                <li key={event.id}>
                  <EventCard event={event} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
};
