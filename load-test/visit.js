// k6 load test of the web server: each virtual visitor loads the page, then the script and styles it names, as a browser would on a first visit.
// Use it as: docker run --rm -i -e BASE_URL=<address> grafana/k6:2.4.0 run - < load-test/visit.js
import http from 'k6/http';
import { check, sleep } from 'k6';

// Reason: the caller passes in the address of the web app under test, so the test never picks a stack on its own.
const baseUrl = __ENV.BASE_URL;
if (!baseUrl) {
  throw new Error(
    'BASE_URL is not set. Set it to the address of the web app under test.',
  );
}

export const options = {
  scenarios: {
    visits: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 50 },
        { duration: '1m', target: 50 },
        { duration: '1m', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<=0'],
    checks: ['rate>=1'],
    http_req_duration: ['p(95)<200'],
  },
};

// Reason: browsers ask for compressed files, and nginx sends them compressed, so the test asks the same way.
const params = { headers: { 'Accept-Encoding': 'gzip' } };

// Reason: built file names change with every build, so they are read from the page rather than written here.
const assetPaths = (page) =>
  [...page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
    (match) => match[1],
  );

export default function visit() {
  const page = http.get(`${baseUrl}/`, params);
  const assets = assetPaths(String(page.body));
  check(page, {
    'page answers 200': (response) => response.status === 200,
    'page names a script and styles': () =>
      assets.some((path) => path.endsWith('.js')) &&
      assets.some((path) => path.endsWith('.css')),
  });

  const files = http.batch(
    assets.map((path) => ['GET', `${baseUrl}${path}`, null, params]),
  );
  check(files, {
    'script and styles answer 200': (responses) =>
      responses.every((response) => response.status === 200),
  });

  // Reason: a real visitor reads the page before the next visit, so each virtual visitor pauses too, and 50 visitors stay 50 people rather than 50 tight loops.
  sleep(1);
}
