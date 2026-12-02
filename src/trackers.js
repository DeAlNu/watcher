// Daftar ringkas layanan pihak ketiga yang umum, dicocokkan ke akhiran host.
// Kategori: replay (rekam sesi), analytics, ads, errors, fingerprint.
const LIST = {
  replay: {
    'hotjar.com': 'Hotjar', 'hotjar.io': 'Hotjar', 'clarity.ms': 'Microsoft Clarity',
    'fullstory.com': 'FullStory', 'logrocket.com': 'LogRocket', 'logrocket.io': 'LogRocket',
    'lr-ingest.io': 'LogRocket', 'lr-ingest.com': 'LogRocket', 'mouseflow.com': 'Mouseflow',
    'smartlook.com': 'Smartlook', 'smartlook.cloud': 'Smartlook', 'inspectlet.com': 'Inspectlet',
    'luckyorange.com': 'Lucky Orange', 'quantummetric.com': 'Quantum Metric',
    'contentsquare.net': 'Contentsquare', 'sessioncam.com': 'SessionCam', 'mc.yandex.ru': 'Yandex Metrica'
  },
  analytics: {
    'google-analytics.com': 'Google Analytics', 'analytics.google.com': 'Google Analytics',
    'googletagmanager.com': 'Google Tag Manager', 'segment.io': 'Segment', 'segment.com': 'Segment',
    'mixpanel.com': 'Mixpanel', 'amplitude.com': 'Amplitude', 'posthog.com': 'PostHog',
    'heapanalytics.com': 'Heap', 'plausible.io': 'Plausible', 'matomo.cloud': 'Matomo',
    'scorecardresearch.com': 'Comscore', 'chartbeat.net': 'Chartbeat', 'omtrdc.net': 'Adobe Analytics',
    'demdex.net': 'Adobe Audience', 'appsflyer.com': 'AppsFlyer', 'adjust.com': 'Adjust',
    'branch.io': 'Branch', 'moengage.com': 'MoEngage', 'clevertap-prod.com': 'CleverTap',
    'cloudflareinsights.com': 'Cloudflare Insights', 'vitals.vercel-insights.com': 'Vercel Analytics'
  },
  ads: {
    'doubleclick.net': 'Google Ads', 'googlesyndication.com': 'Google Ads',
    'googleadservices.com': 'Google Ads', 'connect.facebook.net': 'Meta Pixel',
    'criteo.com': 'Criteo', 'criteo.net': 'Criteo', 'taboola.com': 'Taboola', 'outbrain.com': 'Outbrain',
    'adnxs.com': 'Xandr', 'rubiconproject.com': 'Magnite', 'pubmatic.com': 'PubMatic',
    'amazon-adsystem.com': 'Amazon Ads', 'ads-twitter.com': 'X Ads', 'analytics.tiktok.com': 'TikTok Pixel',
    'ads.linkedin.com': 'LinkedIn Ads', 'bat.bing.com': 'Microsoft Ads'
  },
  errors: {
    'sentry.io': 'Sentry', 'bugsnag.com': 'Bugsnag', 'rollbar.com': 'Rollbar',
    'nr-data.net': 'New Relic', 'newrelic.com': 'New Relic', 'datadoghq.com': 'Datadog',
    'browser-intake-datadoghq.com': 'Datadog', 'datadoghq-browser-agent.com': 'Datadog'
  },
  fingerprint: {
    'fpjs.io': 'Fingerprint', 'fpcdn.io': 'Fingerprint', 'fptls.com': 'Fingerprint',
    'datadome.co': 'DataDome', 'perimeterx.net': 'HUMAN', 'px-cloud.net': 'HUMAN',
    'arkoselabs.com': 'Arkose Labs', 'hcaptcha.com': 'hCaptcha', 'threatmetrix.com': 'ThreatMetrix',
    'sift.com': 'Sift', 'siftscience.com': 'Sift'
  }
};

export const CATEGORY_LABEL = {
  replay: 'session recorder', analytics: 'analytics', ads: 'ads',
  errors: 'error tracker', fingerprint: 'device fingerprint'
};

const INDEX = new Map();
for (const [category, hosts] of Object.entries(LIST)) {
  for (const [host, name] of Object.entries(hosts)) INDEX.set(host, { category, name });
}

export function classifyHost(host) {
  const parts = host.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const hit = INDEX.get(parts.slice(i).join('.'));
    if (hit) return hit;
  }
  return null;
}

const SECOND_LEVEL = new Set(['co', 'com', 'ac', 'go', 'or', 'net', 'web', 'sch', 'my', 'gov', 'edu', 'org', 'mil', 'desa']);

// Perkiraan domain utama tanpa Public Suffix List; cukup untuk .co.id, .go.id, .com.au, dst.
export function siteOf(host) {
  if (/^[\d.]+$/.test(host) || host.includes(':')) return host;
  const p = host.split('.');
  if (p.length <= 2) return host;
  const n = p.at(-1).length === 2 && SECOND_LEVEL.has(p.at(-2)) ? 3 : 2;
  return p.slice(-n).join('.');
}
