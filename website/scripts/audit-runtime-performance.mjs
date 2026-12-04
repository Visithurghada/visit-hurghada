import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE_URL =
  process.env.PERFORMANCE_BASE_URL ??
  'http://127.0.0.1:4322';

const PROFILES = {
  desktop: {
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    cpuRate: 1,
    network: null
  },

  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    cpuRate: 1,
    network: null
  },

  'mobile-throttled': {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    cpuRate: 4,
    network: {
      offline: false,
      latency: 150,
      downloadThroughput: 200000,
      uploadThroughput: 93750,
      connectionType: 'cellular4g'
    }
  }
};

const ROUTES = [
  '/',
  '/en/',
  '/de/',
  '/trip/luxor-day-trip/',
  '/en/checkout/',
  '/de/checkout/'
];

const round = value =>
  Number.isFinite(value)
    ? Number(value.toFixed(2))
    : null;

function calculateCLS(entries) {
  let maximum = 0;
  let current = 0;
  let first = null;
  let previous = null;

  for (const entry of [...entries].sort(
    (a, b) => a.startTime - b.startTime
  )) {
    if (entry.hadRecentInput) continue;

    if (
      first !== null &&
      entry.startTime - previous < 1000 &&
      entry.startTime - first < 5000
    ) {
      current += entry.value;
    } else {
      first = entry.startTime;
      current = entry.value;
    }

    previous = entry.startTime;
    maximum = Math.max(maximum, current);
  }

  return Number(maximum.toFixed(5));
}

async function measure(browser, route, profileName) {
  const profile = PROFILES[profileName];

  const context = await browser.newContext({
    viewport: profile.viewport,
    deviceScaleFactor: profile.deviceScaleFactor,
    serviceWorkers: 'block'
  });

  const page = await context.newPage();

  const errors = [];
  const failedRequests = [];
  const httpErrors = [];

  page.on('pageerror', error => {
    errors.push(error.message);
  });

  page.on('requestfailed', request => {
    failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText
    });
  });

  page.on('response', response => {
    if (response.status() >= 400) {
      httpErrors.push({
        url: response.url(),
        status: response.status()
      });
    }
  });

  try {
    const cdp = await context.newCDPSession(page);

    await cdp.send('Performance.enable');

    await cdp.send('Network.enable');

    await cdp.send('Network.setCacheDisabled', {
      cacheDisabled: true
    });

    await cdp.send('Emulation.setCPUThrottlingRate', {
      rate: profile.cpuRate
    });

    if (profile.network) {
      await cdp.send(
        'Network.emulateNetworkConditions',
        profile.network
      );
    }

    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(3000);

      const state = {
        lcp: [],
        shifts: [],
        longTasks: [],
        observers: [],
        unsupported: []
      };

      window.__runtimePerformanceAudit = state;

      function observe(type, handler) {
        if (
          !PerformanceObserver
            .supportedEntryTypes.includes(type)
        ) {
          state.unsupported.push(type);
          return;
        }

        const observer = new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            handler(entry);
          }
        });

        observer.observe({
          type,
          buffered: true
        });

        state.observers.push({
          observer,
          handler
        });
      }

      observe('largest-contentful-paint', entry => {
        state.lcp.push({
          startTime: entry.startTime,
          renderTime: entry.renderTime,
          loadTime: entry.loadTime,
          size: entry.size,
          url: entry.url,
          tag: entry.element?.tagName ?? null,
          id: entry.element?.id ?? null,
          className:
            entry.element?.getAttribute('class') ?? null,
          text:
            entry.element?.textContent
              ?.trim().slice(0, 150) ?? null
        });
      });

      observe('layout-shift', entry => {
        state.shifts.push({
          startTime: entry.startTime,
          value: entry.value,
          hadRecentInput: entry.hadRecentInput,
          sources: (entry.sources ?? []).map(source => ({
            tag: source.node?.nodeName ?? null,
            id: source.node?.id ?? null,
            className:
              source.node?.getAttribute?.('class') ?? null,
            previousRect: source.previousRect?.toJSON(),
            currentRect: source.currentRect?.toJSON()
          }))
        });
      });

      observe('longtask', entry => {
        state.longTasks.push({
          startTime: entry.startTime,
          duration: entry.duration,
          name: entry.name
        });
      });
    });

    const response = await page.goto(
      new URL(route, BASE_URL).href,
      {
        waitUntil: 'load',
        timeout: 90000
      }
    );

    assert.equal(response?.status(), 200);

    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    // Fixed post-load observation window.
    // No clicks or scrolling during loading measurements.
    await page.waitForTimeout(3000);

    const data = await page.evaluate(() => {
      const state = window.__runtimePerformanceAudit;

      for (const { observer, handler } of state.observers) {
        for (const entry of observer.takeRecords()) {
          handler(entry);
        }

        observer.disconnect();
      }

      const navigation =
        performance.getEntriesByType('navigation')[0];

      const paints = Object.fromEntries(
        performance.getEntriesByType('paint')
          .map(entry => [
            entry.name,
            entry.startTime
          ])
      );

      const resources =
        performance.getEntriesByType('resource')
          .map(entry => ({
            url: entry.name,
            initiatorType: entry.initiatorType,
            startTime: entry.startTime,
            duration: entry.duration,
            fetchStart: entry.fetchStart,
            requestStart: entry.requestStart,
            responseStart: entry.responseStart,
            responseEnd: entry.responseEnd,
            transferSize: entry.transferSize,
            encodedBodySize: entry.encodedBodySize,
            decodedBodySize: entry.decodedBodySize,
            renderBlockingStatus:
              entry.renderBlockingStatus ?? null
          }));

      return {
        navigation: navigation.toJSON(),
        paints,
        resources,
        lcp: state.lcp,
        shifts: state.shifts,
        longTasks: state.longTasks,
        unsupported: state.unsupported,
        observationEnd: performance.now(),
        title: document.title,
        language: document.documentElement.lang,
        viewportWidth: window.innerWidth,
        documentWidth:
          document.documentElement.scrollWidth,
        visibility: document.visibilityState,
        readyState: document.readyState
      };
    });

    const cdpMetrics = Object.fromEntries(
      (await cdp.send('Performance.getMetrics'))
        .metrics.map(metric => [
          metric.name,
          metric.value
        ])
    );

    const lcp = data.lcp.at(-1) ?? null;

    const nav = data.navigation;

    const blockingTime = data.longTasks.reduce(
      (sum, task) => sum + Math.max(
        0,
        task.duration - 50
      ),
      0
    );

    const resourceGroups = {};

    for (const resource of data.resources) {
      const type = resource.initiatorType;

      resourceGroups[type] ??= {
        count: 0,
        transferBytes: 0,
        encodedBytes: 0
      };

      resourceGroups[type].count++;

      resourceGroups[type].transferBytes +=
        resource.transferSize;

      resourceGroups[type].encodedBytes +=
        resource.encodedBodySize;
    }

    const metrics = {
      ttfbMs: round(nav.responseStart),
      fcpMs: round(
        data.paints['first-contentful-paint']
      ),
      lcpMs: round(lcp?.startTime),
      cls: calculateCLS(data.shifts),
      domContentLoadedMs: round(
        nav.domContentLoadedEventEnd
      ),
      loadMs: round(nav.loadEventEnd),
      longTaskCount: data.longTasks.length,
      observedBlockingTimeMs: round(blockingTime),
      resourceCount: data.resources.length,
      resourceTransferBytes:
        data.resources.reduce(
          (sum, item) => sum + item.transferSize,
          0
        ),
      navigationTransferBytes: nav.transferSize,
      scriptDurationMs: round(
        cdpMetrics.ScriptDuration * 1000
      ),
      layoutDurationMs: round(
        cdpMetrics.LayoutDuration * 1000
      ),
      styleDurationMs: round(
        cdpMetrics.RecalcStyleDuration * 1000
      ),
      jsHeapUsedBytes:
        cdpMetrics.JSHeapUsedSize ?? null
    };

    return {
      route,
      profile: profileName,
      configuration: profile,
      metrics,
      lcpElement: lcp,
      resourceGroups,
      horizontalOverflow:
        data.documentWidth > data.viewportWidth,
      errors,
      failedRequests,
      httpErrors,
      raw: data,
      cdpMetrics
    };

  } finally {
    await context.close();
  }
}

const smoke = process.argv.includes('--smoke');

const profileArg = process.argv.find(
  arg => arg.startsWith('--profile=')
)?.split('=')[1];

const routeArg = process.argv.find(
  arg => arg.startsWith('--route=')
)?.slice('--route='.length);

const outputArg = process.argv.find(
  arg => arg.startsWith('--output=')
)?.slice('--output='.length);

const runsArg = process.argv.find(
  arg => arg.startsWith('--runs=')
)?.split('=')[1];

const runs = smoke ? 1 : Number(runsArg ?? 3);

assert.ok(
  Number.isInteger(runs) &&
  runs >= 1 &&
  runs <= 10,
  'Invalid repetition count'
);

const profiles = smoke
  ? ['mobile']
  : profileArg
    ? [profileArg]
    : Object.keys(PROFILES);

const routes = smoke
  ? ['/en/']
  : routeArg
    ? [routeArg]
    : ROUTES;

for (const profile of profiles) {
  assert.ok(
    Object.hasOwn(PROFILES, profile),
    `Unknown profile: ${profile}`
  );
}

for (const route of routes) {
  assert.ok(
    ROUTES.includes(route),
    `Unknown route: ${route}`
  );
}

const browser = await chromium.launch({
  headless: true
});

const results = [];
const failures = [];
const browserVersion = browser.version();

try {
  for (const profile of profiles) {
    for (const route of routes) {
      for (let run = 1; run <= runs; run++) {
        try {
          const result = await measure(
            browser,
            route,
            profile
          );

          results.push({
            run,
            ...result
          });

          assert.equal(result.errors.length, 0);
          assert.equal(result.failedRequests.length, 0);
          assert.equal(result.httpErrors.length, 0);
          assert.equal(result.horizontalOverflow, false);
          assert.equal(result.raw.unsupported.length, 0);

          assert.ok(
            result.metrics.fcpMs !== null,
            'Missing FCP measurement'
          );

          assert.ok(
            result.metrics.lcpMs !== null,
            'Missing LCP measurement'
          );

          console.log(
            `PASS: ${profile} | ${route} | run ${run}`
          );

        } catch (error) {
          failures.push({
            profile,
            route,
            run,
            error: error.message
          });

          console.error(
            `FAIL: ${profile} | ${route} | ${error.message}`
          );
        }
      }
    }
  }
} finally {
  await browser.close();
}

const report = {
  schemaVersion: 1,
  timestamp: new Date().toISOString(),
  browserVersion,
  baseUrl: BASE_URL,
  measurementType: 'controlled-local-laboratory',
  postLoadObservationMs: 3000,
  expectedSessions:
    profiles.length * routes.length * runs,
  results,
  failures
};

if (outputArg) {
  await fs.mkdir(
    path.dirname(outputArg),
    { recursive: true }
  );

  await fs.writeFile(
    outputArg,
    JSON.stringify(report, null, 2)
  );

  console.log('Report:', outputArg);
}

console.table(
  results.map(result => ({
    profile: result.profile,
    route: result.route,
    run: result.run,
    TTFB: result.metrics.ttfbMs,
    FCP: result.metrics.fcpMs,
    LCP: result.metrics.lcpMs,
    CLS: result.metrics.cls,
    longTasks: result.metrics.longTaskCount,
    blockingMs:
      result.metrics.observedBlockingTimeMs,
    requests: result.metrics.resourceCount
  }))
);

console.log('Expected sessions:', report.expectedSessions);
console.log('Recorded sessions:', results.length);
console.log('Failures:', failures.length);

assert.equal(failures.length, 0);
assert.equal(results.length, report.expectedSessions);

console.log('PASS: Runtime performance audit');
