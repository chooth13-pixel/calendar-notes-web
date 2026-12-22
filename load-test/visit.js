// Use it as: docker run --rm -i -e BASE_URL=<address> grafana/k6:2.4.0 run - < load-test/visit.js
import http from 'k6/http';
import { check, sleep } from 'k6';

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

  sleep(1);
}
