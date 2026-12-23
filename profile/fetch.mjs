// Reads public GitHub numbers and saves them to profile/data/github.json.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const dir = new URL('./', import.meta.url);
const { username } = JSON.parse(await readFile(new URL('config.json', dir), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN, so nothing was fetched. The cards will use sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const body = await res.json();
  if (body.errors) throw new Error(body.errors.map((e) => e.message).join('; '));
  return body.data.user;
}

const user = await gql(`query($login: String!) { user(login: $login) {
  followers { totalCount }
  pullRequests { totalCount }
  issues { totalCount }
  contributionsCollection {
    totalCommitContributions
    contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
  }
} }`, { login: username });

const sizes = {};
let stars = 0, repos = 0, after = null;
do {
  const page = (await gql(`query($login: String!, $after: String) { user(login: $login) {
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { isFork stargazerCount languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
    } } }`, { login: username, after })).repositories;
  repos = page.totalCount;
  for (const r of page.nodes) {
    stars += r.stargazerCount;
    if (!r.isFork) for (const e of r.languages.edges) sizes[e.node.name] = (sizes[e.node.name] ?? 0) + e.size;
  }
  after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (after);

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const cal = user.contributionsCollection.contributionCalendar;
const data = {
  stats: {
    contributions: cal.totalContributions,
    commits: user.contributionsCollection.totalCommitContributions,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    repos, stars,
    followers: user.followers.totalCount,
  },
  languages: { basis: 'code', sizes },
  days: cal.weeks.flatMap((w) => w.contributionDays).map((d) => [d.date, LEVEL[d.contributionLevel], d.contributionCount]),
};
await mkdir(new URL('data/', dir), { recursive: true });
await writeFile(new URL('data/github.json', dir), JSON.stringify(data));
console.log(`Saved ${data.days.length} days and ${repos} repos.`);
