import { Outlet, useMatch, useParams } from 'react-router';
import { Toolbar } from './Toolbar';

export const Frame = () => {
  const params = useParams();
  const view = useMatch('/week/:date') ? 'week' : 'day';
  return (
    <>
      <Toolbar view={view} date={params.date!} />
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </>
  );
};
