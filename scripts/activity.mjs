import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DAY = 86_400_000;
const WEEKS = 26;
const owner = 'Ryan-hasi';

function reportingPeriod(now = new Date()) {
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return { start: end - WEEKS * 7 * DAY, end };
}

async function github(path, { emptyRepository = false } = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Ryan-hasi-profile-activity',
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = await fetch('https://api.github.com' + path, {
      headers, signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) return response.json();
    if (emptyRepository && response.status === 409) {
      const problem = await response.json();
      if (/repository is empty/i.test(problem.message)) return [];
    }
    const retryAfter = Number(response.headers.get('retry-after'));
    const retryable = [429, 500, 502, 503, 504].includes(response.status) ||
      (response.status === 403 && retryAfter > 0);
    if (!retryable || attempt === 3 || retryAfter > 30) {
      throw new Error('GitHub returned HTTP ' + response.status + ' for ' + path.split('?')[0]);
    }
    await new Promise(resolve => setTimeout(resolve, 1000 * Math.max(2 ** attempt, retryAfter)));
  }
}

async function* pages(get, path, params = {}, options = {}) {
  const perPage = 100;
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({ ...params, per_page: String(perPage), page: String(page) });
    const entries = await get(path + '?' + query, options);
    if (!Array.isArray(entries)) throw new Error('Unexpected GitHub response for ' + path);
    yield* entries;
    if (entries.length < perPage) break;
  }
}

async function collect(period, get = github) {
  const weeks = Array(WEEKS).fill(0);
  const languages = new Map();
  const seenRepos = new Set();
  let latestRelease = null;
  for await (const repo of pages(get, '/users/' + owner + '/repos', { type: 'owner', sort: 'full_name' })) {
    if (repo.private || repo.fork || repo.owner.login.toLowerCase() !== owner.toLowerCase()) continue;
    if (seenRepos.has(repo.id)) continue;
    seenRepos.add(repo.id);
    if (repo.language) languages.set(repo.language, (languages.get(repo.language) ?? 0) + 1);
    const path = '/repos/' + owner + '/' + encodeURIComponent(repo.name);
    const filters = {
      author: owner, sha: repo.default_branch,
      since: new Date(period.start).toISOString(), until: new Date(period.end - 1000).toISOString(),
    };
    const seenCommits = new Set();
    for await (const commit of pages(get, path + '/commits', filters, { emptyRepository: true })) {
      if (seenCommits.has(commit.sha)) continue;
      seenCommits.add(commit.sha);
      const time = Date.parse(commit.commit.committer.date);
      if (!Number.isFinite(time)) throw new Error('Missing commit timestamp in ' + repo.name);
      const week = Math.floor((time - period.start) / (7 * DAY));
      if (week >= 0 && week < WEEKS) weeks[week]++;
    }
    for await (const release of pages(get, path + '/releases')) {
      if (release.draft || !release.published_at) continue;
      const published = Date.parse(release.published_at);
      if (!Number.isFinite(published)) throw new Error('Invalid release timestamp in ' + repo.name);
      if (!latestRelease || published > latestRelease.published) {
        latestRelease = { repo: repo.name, tag: release.tag_name, published };
      }
    }
  }
  const ranked = [...languages].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en'));
  return { ...period, weeks, languages: ranked, repoCount: seenRepos.size, latestRelease };
}

function date(time, options) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', timeZone: 'UTC', ...options,
  }).format(time);
}

function xml(value) {
  const entities = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' };
  return String(value).replace(/[<>&"']/g, char => entities[char]);
}

function shorten(value, limit) {
  const chars = [...value];
  return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : value;
}

function render(data) {
  const { weeks, languages, latestRelease, repoCount, start, end } = data;
  const commits = weeks.reduce((a, b) => a + b, 0);
  const peak = Math.max(1, ...weeks);
  const bars = weeks.map((count, i) => {
    const x = 462 + i * 27;
    const height = count ? Math.max(1, Math.round(98 * count / peak)) : 0;
    const bar = count ? `<rect x="${x}" y="${194 - height}" width="15" height="${height}" fill="#c2ff4a"/>` : '';
    return `<g><title>${date(start + i * 7 * DAY)}: ${count} commits</title><path d="M${x} 195h15" stroke="#526045"/>${bar}</g>`;
  }).join('\n    ');
  const languageList = languages.slice(0, 3).map(([name]) => name).join(' · ') || 'None classified';
  const releaseText = latestRelease ? latestRelease.tag : 'None published';
  const releaseSource = latestRelease ? latestRelease.repo + ' / ' + date(latestRelease.published, { year: 'numeric' }) : '';
  const scope = repoCount + ' owned public ' + (repoCount === 1 ? 'repository' : 'repositories') + ' · forks excluded';
  const summary = commits + ' commits by ' + owner + ' on the default branches of ' + scope +
    ', from ' + date(start, { year: 'numeric' }) + ' through ' + date(end - DAY, { year: 'numeric' }) +
    ' UTC. Primary languages ranked by number of repositories: ' + (languages.map(([n, v]) => n + ' (' + v + ')').join(', ') || 'none') +
    '. Latest published release: ' + releaseText + (releaseSource ? ', ' + releaseSource : '') + '.';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360" viewBox="0 0 1200 360" role="img" aria-labelledby="title desc">
  <title id="title">GitHub activity · Ryan Hasenfratz</title>
  <desc id="desc">${xml(summary)}</desc>
  <style>
    text{font-family:Arial,Helvetica,sans-serif;fill:#f0f1e9}
    .label,.date{font-family:ui-monospace,Consolas,monospace;fill:#b6bcb0}
    .label{font-size:17px;letter-spacing:1.1px}.date{font-size:19px}.value{font-size:30px}
    .small{display:none}.scan{animation:scan 12s linear infinite}
    @keyframes scan{from{transform:translateX(0)}to{transform:translateX(712px)}}
    @media(prefers-reduced-motion:reduce){.scan{display:none}}
    @media(max-width:540px){.large{display:none}.small{display:inline}.label{font-size:28px;letter-spacing:0}.value{font-size:36px}.date{font-size:27px}}
  </style>
  <defs><clipPath id="plot"><rect x="460" y="83" width="695" height="112"/></clipPath>
    <clipPath id="languages"><rect x="42" y="285" width="678" height="44"/></clipPath>
    <clipPath id="release"><rect x="742" y="285" width="414" height="44"/></clipPath></defs>
  <rect width="1200" height="360" fill="#050505"/>
  <path d="M42 1h1116 M42 250h1116" stroke="#384036"/>
  <text class="label" x="44" y="48">GITHUB ACTIVITY</text>
  <text class="date" x="1154" y="48" text-anchor="end">${date(end, { year: 'numeric' }).toUpperCase()} UTC</text>
  <text x="41" y="157" font-size="98" font-weight="700" letter-spacing="-6">${commits.toLocaleString('en-US')}</text>
  <text class="value" x="46" y="199">Authored commits</text>
  <text class="label large" x="46" y="228">26 WEEKS · DEFAULT BRANCHES</text>
  <text class="label small" x="46" y="232">26 WEEKS</text>
  <g clip-path="url(#plot)">
    <path d="M462 96h695 M462 145h695" fill="none" stroke="#283024" stroke-dasharray="3 7"/>
    ${bars}
    <path class="scan" d="M453 83v112" stroke="#c2ff4a" opacity=".22"/>
  </g>
  <text class="date" x="462" y="228">${date(start).toUpperCase()}</text>
  <text class="date" x="1154" y="228" text-anchor="end">${date(end - DAY).toUpperCase()}</text>
  <text class="label" x="46" y="282">PRIMARY LANGUAGES</text>
  <text class="value" x="44" y="322" clip-path="url(#languages)">${xml(shorten(languageList, 38))}</text>
  <text class="label" x="744" y="282">LATEST RELEASE</text>
  <text class="value" x="742" y="322" clip-path="url(#release)">${xml(shorten(releaseText, 19))}</text>
  <text class="label large" x="46" y="348">${xml(scope)}</text>
  <text class="label large" x="744" y="348">${xml(shorten(releaseSource, 36))}</text>
</svg>
`;
}

export { collect, render, reportingPeriod };

async function main() {
  const output = new URL('../assets/activity.svg', import.meta.url);
  const content = render(await collect(reportingPeriod()));
  await mkdir(new URL('.', output), { recursive: true });
  const temporary = fileURLToPath(output) + '.' + process.pid + '.tmp';
  try {
    await writeFile(temporary, content, 'utf8');
    await rename(temporary, output);
  } finally {
    await rm(temporary, { force: true });
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
