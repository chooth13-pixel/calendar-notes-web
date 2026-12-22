# Reason: each Playwright version needs its own browser build, so the Playwright version below must match the @playwright/test version in package-lock.json.
# Reason: the @axe-core/playwright version below matches package-lock.json too, so the accessibility scans run the same rules here as in the dev checks.
# Reason: the pipeline's scan stops on any high or critical finding, so the base image's own packages are upgraded first, or fixes Debian has released would be missed.
# Reason: Xvfb, the X fonts and CUPS, which --with-deps installs, serve only headed runs and full Chrome, so they are removed, and their scan findings go with them.
# Reason: npm's bundled libraries would only bring scan findings that this build can't fix, so npm is removed and the tests start with Playwright's own command instead of npx.
# Reason: the pipeline passes the day's date as UPGRADE_DAY, so the step below, Playwright install included, runs again once a day instead of Docker reusing an older result.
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
