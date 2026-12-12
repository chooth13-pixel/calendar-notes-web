# The end-to-end test image: the Playwright tests and the test runner, run against the web app at BASE_URL.
# calendar-notes-gitops runs it at the same version as the web image, so the tests always match the app.
# Use it as: docker run --rm --init --ipc=host -e BASE_URL=<address> <image>
# It starts from a slim Node image and adds only what the tests use: the Playwright and axe npm packages, which the tests import, and Chromium's headless shell, the browser build Playwright runs headless tests with, with the system libraries it needs. The tests run in desktop Chromium only (see playwright.config.ts), so Firefox, WebKit and a full Chromium are left out. A test that needs another browser, or app code from src/ with its libraries, would need them added here.
# The Playwright version below must match the @playwright/test version in package-lock.json, because each Playwright version needs its own browser build. Change both together. The @axe-core/playwright version below matches package-lock.json too, so the accessibility scans run the same rules here as in the dev checks.
# The system libraries come from Debian when the image is built, so each day's first build picks up newer patch versions of them. The base image's own packages are upgraded first, so every fix Debian has released is in, because the pipeline's scan stops on a high or critical finding only when a fix exists. The apt lists are removed afterwards to keep the image small.
# npm, npx and npm's cache are removed once Playwright is installed, because the image never needs them again, and the libraries npm bundles would only bring scan findings that this build can't fix. The tests are started with Playwright's own command instead of npx.
# The pipeline passes the day's date as UPGRADE_DAY, so the step below runs again once a day instead of Docker reusing an older result. The Playwright install is in the same step, so it re-runs with it.
FROM node:24-trixie-slim
WORKDIR /tests
ARG UPGRADE_DAY
RUN apt-get update \
  && apt-get upgrade -y \
  && npm install --no-audit --no-fund --save-exact @playwright/test@1.65.1 @axe-core/playwright@4.14.1 \
  && npx playwright install --with-deps --only-shell chromium \
  && rm -rf /var/lib/apt/lists/* \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /root/.npm
COPY playwright.config.ts ./
COPY e2e ./e2e
CMD ["./node_modules/.bin/playwright", "test"]
