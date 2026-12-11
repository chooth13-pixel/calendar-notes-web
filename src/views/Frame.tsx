import { Outlet, useMatch, useParams } from 'react-router';
import { DataMenu } from './DataMenu';
import { NoticeBanner } from './NoticeBanner';
import { Toolbar, type View } from './Toolbar';

export const Frame = () => {
  const params = useParams();
  let view: View = 'day';
  if (useMatch('/week/:date')) {
    view = 'week';
  }
  if (useMatch('/month/:date')) {
    view = 'month';
  }
  return (
    <>
      <NoticeBanner />
      <Toolbar view={view} date={params.date!} menu={<DataMenu />} />
      <main className="flex min-h-0 flex-1 flex-col overflow-auto">
        <Outlet />
      </main>
    </>
  );
};
