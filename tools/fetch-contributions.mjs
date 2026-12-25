// Reads weekly contribution totals for the accounts listed in data/accounts.json and writes
// data/contributions.json. Only counts are stored: no repository names, no commit text.
// Locally it signs in with the gh CLI per account; in a workflow set GH_TOKEN instead.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { accounts } = JSON.parse(readFileSync(root + 'data/accounts.json', 'utf8'));
const QUERY = 'query($l:String!){user(login:$l){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}';

function token(login) {
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  try { return execFileSync('gh', ['auth', 'token', '--user', login], { encoding: 'utf8' }).trim(); } catch { return ''; }
}
const byWeek = new Map();
for (const login of accounts) {
  const raw = execFileSync('gh', ['api', 'graphql', '-f', `query=${QUERY}`, '-f', `l=${login}`], { encoding: 'utf8', env: { ...process.env, GH_TOKEN: token(login) } });
  const weeks = JSON.parse(raw).data.user.contributionsCollection.contributionCalendar.weeks;
  for (const w of weeks) {
    const start = w.contributionDays[0].date;
    byWeek.set(start, (byWeek.get(start) ?? 0) + w.contributionDays.reduce((s, d) => s + d.contributionCount, 0));
  }
}
const weeks = [...byWeek.entries()].sort().slice(-52).map(([start, count]) => ({ start, count }));
const out = { generated: new Date().toISOString().slice(0, 10), accounts, total: weeks.reduce((s, w) => s + w.count, 0), weeks };
writeFileSync(root + 'data/contributions.json', JSON.stringify(out, null, 1) + '\n');
console.log(`contributions: ${out.total} over ${weeks.length} weeks for ${accounts.join(', ')}`);
