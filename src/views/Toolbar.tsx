import { useId, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { dayLabel, monthLabel, weekLabel } from '../dates/labels';
import { shiftDate, shiftMonth } from '../dates/shift';
import { today } from '../dates/today';

/**
 * The calendar view a page shows.
 */
export type View = 'day' | 'week' | 'month';

const button =
  'rounded border border-orange-300 bg-white px-3 py-1 text-orange-900 hover:bg-orange-50';
const heading = 'ml-2 font-serif text-xl font-medium text-orange-900';
const tab =
  'px-4 py-1 text-orange-900 hover:bg-orange-50 aria-[current=page]:bg-orange-700 aria-[current=page]:text-white';

/**
 * The page's header:
 * - Today, previous and next buttons
 * - the heading for the view's date
 * - the view tabs
 * - `menu` at its right end
 * @example <Toolbar view="week" date="2026-12-09" menu={<DataMenu />} />
 */
export const Toolbar = ({
  view,
  date,
  menu,
}: {
  view: View;
  date: string;
  menu?: ReactNode;
}) => {
  const id = useId();
  return (
    <header aria-labelledby={id} className="flex items-center gap-2 p-2">
      {view === 'day' && <DayPanel date={date} id={id} />}
      {view === 'week' && <WeekPanel date={date} id={id} />}
      {view === 'month' && <MonthPanel date={date} id={id} />}
      <TabPanel date={date} />
      {menu}
    </header>
  );
};

const TabPanel = ({ date }: { date: string }) => (
  <nav
    aria-label="Views"
    className="ml-auto flex overflow-hidden rounded border border-orange-300 bg-white"
  >
    <NavLink to={`/day/${date}`} className={tab}>
      Day
    </NavLink>
    <NavLink to={`/week/${date}`} className={tab}>
      Week
    </NavLink>
    <NavLink to={`/month/${date}`} className={tab}>
      Month
    </NavLink>
  </nav>
);

const DayPanel = ({ date, id }: { date: string; id: string }) => (
  <>
    <Link to={`/day/${today()}`} className={button}>
      Today
    </Link>
    <Link
      to={`/day/${shiftDate(date, -1)}`}
      aria-label="Previous day"
      className={button}
    >
      &lt;
    </Link>
    <Link
      to={`/day/${shiftDate(date, 1)}`}
      aria-label="Next day"
      className={button}
    >
      &gt;
    </Link>
    <h1 id={id} className={heading}>
      {dayLabel(date)}
    </h1>
  </>
);

const WeekPanel = ({ date, id }: { date: string; id: string }) => (
  <>
    <Link to={`/week/${today()}`} className={button}>
      Today
    </Link>
    <Link
      to={`/week/${shiftDate(date, -7)}`}
      aria-label="Previous week"
      className={button}
    >
      &lt;
    </Link>
    <Link
      to={`/week/${shiftDate(date, 7)}`}
      aria-label="Next week"
      className={button}
    >
      &gt;
    </Link>
    <h1 id={id} className={heading}>
      {weekLabel(date)}
    </h1>
  </>
);

const MonthPanel = ({ date, id }: { date: string; id: string }) => (
  <>
    <Link to={`/month/${today()}`} className={button}>
      Today
    </Link>
    <Link
      to={`/month/${shiftMonth(date, -1)}`}
      aria-label="Previous month"
      className={button}
    >
      &lt;
    </Link>
    <Link
      to={`/month/${shiftMonth(date, 1)}`}
      aria-label="Next month"
      className={button}
    >
      &gt;
    </Link>
    <h1 id={id} className={heading}>
      {monthLabel(date)}
    </h1>
  </>
);
