# The end-to-end test image: the Playwright tests and the test runner, run against the web app at BASE_URL.
# calendar-notes-gitops runs it at the same version as the web image, so the tests always match the app.
# Use it as: docker run --rm --init --ipc=host -e BASE_URL=<address> <image>
# It starts from a slim Node image and adds only what the tests use: the Playwright and axe npm packages, which the tests import, and Chromium's headless shell, the browser build Playwright runs headless tests with, with the system libraries it needs. A test that needs another browser, or app code from src/ with its libraries, would need them added here.
# Reason: the tests run in desktop Chromium only (see playwright.config.ts), so Firefox, WebKit and a full Chromium are left out.
# Reason: each Playwright version needs its own browser build, so the Playwright version below must match the @playwright/test version in package-lock.json.
# Reason: the @axe-core/playwright version below matches package-lock.json too, so the accessibility scans run the same rules here as in the dev checks.
# Reason: the system libraries come from Debian when the image is built, so each day's first build picks up newer patch versions of them. The pipeline's scan stops on any high or critical finding, whether or not a fix exists, so the base image's own packages are upgraded first, and every fix Debian has released is in. The apt lists are removed afterwards to keep the image small.
# Reason: Playwright's --with-deps also installs Xvfb and the X fonts, which only headed runs use, and the CUPS printing library, which only full Chrome uses. The headless shell the tests run needs neither, so they are removed, with the libraries only they need, and their scan findings go with them.
# Reason: the image never needs npm, npx or npm's cache once Playwright is installed, and the libraries npm bundles would only bring scan findings that this build can't fix, so they are removed. The tests are started with Playwright's own command instead of npx.
# Reason: the pipeline passes the day's date as UPGRADE_DAY, so the step below runs again once a day instead of Docker reusing an older result. The Playwright install is in the same step, so it re-runs with it.
FROM node:24-trixie-slim
WORKDIR /tests
ARG UPGRADE_DAY
RUN apt-get update \
  && apt-get upgrade -y \
  && npm install --no-audit --no-fund --save-exact @playwright/test@1.65.1 @axe-core/playwright@4.14.1 \
  && npx playwright install --with-deps --only-shell chromium \
  && apt-get purge -y --auto-remove xvfb xfonts-encodings xfonts-scalable xfonts-utils libcups2t64 \
  && rm -rf /var/lib/apt/lists/* \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /root/.npm
COPY playwright.config.ts ./
COPY e2e ./e2e
CMD ["./node_modules/.bin/playwright", "test"]
