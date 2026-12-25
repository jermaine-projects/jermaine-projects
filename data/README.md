# How The Block works

`accounts.json` lists the GitHub accounts that belong to the profile owner. `tools/fetch-contributions.mjs` reads only the weekly contribution totals for those accounts and writes `contributions.json`: a week start date and a count, nothing else (no repository names, no commit text).

The picture draws one building per week. Windows lit = `1 + floor(log2(count))`, capped at six; zero contributions means no lit windows. Nothing is added or smoothed, and nothing is committed just to light a window.
