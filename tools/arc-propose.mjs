// Looks for new real events (published releases and merged pull requests) in the PUBLIC repositories
// listed in data/arc-sources.json and adds them to arc/events.json as "proposed".
// It never creates a chapter by itself: the owner changes a status to "approved" first.
// No dependencies. Uses GITHUB_TOKEN when set (a workflow provides it).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { repos } = JSON.parse(readFileSync(root + 'data/arc-sources.json', 'utf8'));
const eventsFile = root + 'arc/events.json';
const events = JSON.parse(readFileSync(eventsFile, 'utf8'));
const seen = new Set(events.events.map(e => e.id));
const headers = { accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };
const get = async url => { const r = await fetch(url, { headers }); if (!r.ok) throw new Error(`${url} -> ${r.status}`); return r.json(); };

let added = 0;
for (const repo of repos) {
  const info = await get(`https://api.github.com/repos/${repo}`);
  if (info.private) { console.log(`skip ${repo}: not public`); continue; }
  const releases = await get(`https://api.github.com/repos/${repo}/releases?per_page=5`);
  for (const r of releases.filter(r => !r.draft && !r.prerelease)) {
    const id = `${repo}#release-${r.id}`;
    if (!seen.has(id)) { events.events.push({ id, repo, kind: 'Release published', ref: r.tag_name, title: r.name || r.tag_name, date: r.published_at.slice(0, 10), url: r.html_url, status: 'proposed' }); seen.add(id); added++; }
  }
  const pulls = await get(`https://api.github.com/repos/${repo}/pulls?state=closed&per_page=15`);
  for (const p of pulls.filter(p => p.merged_at)) {
    const id = `${repo}#pr-${p.number}`;
    if (!seen.has(id)) { events.events.push({ id, repo, kind: 'Merged pull request', ref: `PR #${p.number}`, title: p.title, date: p.merged_at.slice(0, 10), url: p.html_url, status: 'proposed' }); seen.add(id); added++; }
  }
}
if (added) writeFileSync(eventsFile, JSON.stringify(events, null, 2) + '\n');
console.log(added ? `${added} new event(s) proposed` : 'no new events; nothing to change');
