# The end-to-end test image: the Playwright tests and the test runner, run against the web app at BASE_URL.
# calendar-notes-gitops runs it at the same version as the web image, so the tests always match the app.
# Use it as: docker run --rm --init --ipc=host -e BASE_URL=<address> <image>
# It starts from a slim Node image and adds only what the tests use: the Playwright npm package, which the tests import, and Chromium's headless shell, the browser build Playwright runs headless tests with, with the system libraries it needs. The tests run in desktop Chromium only (see playwright.config.ts), so Firefox, WebKit and a full Chromium are left out. A test that needs another browser, or app code from src/ with its libraries, would need them added here.
# The Playwright version below must match the @playwright/test version in package-lock.json, because each Playwright version needs its own browser build. Change both together.
# The system libraries come from Debian when the image is built, so a rebuild can pick up newer patch versions of them. The base image's own packages are upgraded first, so every fix Debian has released is in, because the pipeline's scan stops on a high or critical finding only when a fix exists. The apt lists are removed afterwards to keep the image small.
FROM node:24-trixie-slim
WORKDIR /tests
RUN apt-get update \
  && apt-get upgrade -y \
  && npm install --no-audit --no-fund --save-exact @playwright/test@1.65.1 \
  && npx playwright install --with-deps --only-shell chromium \
  && rm -rf /var/lib/apt/lists/*
COPY playwright.config.ts ./
COPY e2e ./e2e
CMD ["npx", "playwright", "test"]
