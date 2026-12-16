import { format, parseISO } from 'date-fns';
import { useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import { CalendarEvent } from '../data/event-store';
import { today } from '../dates/today';
import { useFittingSlots } from '../hooks/use-fitting-slots';
import { useMonthEventsFor } from '../hooks/use-month-events';
import { EventCard } from './EventCard';
import { EventForm } from './EventForm';
import { fitEntries } from './fit-entries';

const section =
  'flex min-h-0 min-w-0 cursor-pointer flex-col overflow-hidden bg-amber-50 aria-[current=date]:bg-golden data-[outside-month]:bg-gray-50 data-[outside-month]:text-gray-500';

/**
 * The month page: the 6-week grid of the month holding the date, each cell named by its short date, such as "Wed 9 Dec". Each cell shows as many events as fit, then a "+N more" link to its day.
 * @example <MonthView date="2026-12-09" />
 */
export const MonthView = ({ date }: { date: string }) => {
  const currentMonth = parseISO(date).getMonth();
  const { data: monthEvents = {} } = useMonthEventsFor(date);
  const gridRef = useRef<HTMLDivElement>(null);
  const slots = useFittingSlots(gridRef, monthEvents);
  const [formData, setFormData] = useState<{
    date: string;
    event?: CalendarEvent;
  } | null>(null);

  const addOnEmptySpace = (day: string) => (clicked: MouseEvent) => {
    if ((clicked.target as Element).closest('button, a')) return;
    setFormData({ date: day });
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-x-auto">
      <div
        ref={gridRef}
        className="grid min-w-[56rem] flex-1 grid-cols-7 grid-rows-6 gap-px border border-orange-200 bg-orange-200"
      >
        {Object.entries(monthEvents).map(([day, events]) => {
          const isOutside = parseISO(day).getMonth() !== currentMonth;
          const { shown, more } = fitEntries(events, slots);
          return (
            <section
              data-outside-month={isOutside ? '' : undefined}
              key={day}
              className={section}
              aria-label={format(parseISO(day), 'EEE d MMM')}
              aria-current={day === today() ? 'date' : undefined}
              onClick={addOnEmptySpace(day)}
            >
              <h2
                id={day}
                className="flex justify-center p-1 font-serif font-medium"
              >
                <Link
                  to={`/day/${day}`}
                  aria-label={format(parseISO(day), 'EEE d MMM')}
                  className="rounded px-1 hover:bg-amber-100"
                >
                  {format(parseISO(day), 'd')}
                </Link>
              </h2>
              <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden p-1">
                {shown.map((event) => (
                  <li key={event.id} className="cursor-default">
                    <EventCard
                      event={event}
                      onEdit={() => setFormData({ date: event.date, event })}
                      mini
                    />
                  </li>
                ))}
                {more > 0 && (
                  <li className="px-1 text-sm">
                    <Link to={`/day/${day}`} className="hover:underline">
                      +{more} more
                    </Link>
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
      {formData && (
        <EventForm
          date={formData.date}
          event={formData.event}
          onClose={() => setFormData(null)}
        />
      )}
    </div>
  );
};
