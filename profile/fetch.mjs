import { readFile, writeFile, mkdir } from 'node:fs/promises';

const cfg = JSON.parse(await readFile('profile/config.json', 'utf8'));
const token = process.env.GITHUB_TOKEN;
const login = cfg.username || process.env.GITHUB_REPOSITORY_OWNER;
if (login) { // your GitHub avatar is used when there is no profile/photo.jpg
  const res = await fetch(`https://github.com/${login}.png?size=460`).catch(() => null);
  if (res?.ok) {
    await mkdir('profile/data', { recursive: true });
    await writeFile('profile/data/avatar.png', Buffer.from(await res.arrayBuffer()));
  }
}
if (!token || !login) {
  console.log(!token ? 'No GITHUB_TOKEN: skipping fetch.' : 'Set "username" in profile/config.json. Skipping fetch.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  return json.data;
}

const { user } = await gql(`query($login:String!){ user(login:$login){
  followers{ totalCount }
  contributionsCollection{
    totalCommitContributions totalPullRequestContributions totalIssueContributions
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
  }
}}`, { login });

const repos = [];
let cursor = null, total = 0;
do {
  const d = await gql(`query($login:String!,$cursor:String){ user(login:$login){
    repositories(first:100, after:$cursor, ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC,
      orderBy:{field:PUSHED_AT,direction:DESC}){
      totalCount pageInfo{ hasNextPage endCursor }
      nodes{
        name url description stargazerCount pushedAt
        primaryLanguage{ name }
        repositoryTopics(first:5){ nodes{ topic{ name } } }
        languages(first:10){ edges{ size node{ name } } }
      }
    } } }`, { login, cursor });
  const r = d.user.repositories;
  total = r.totalCount; repos.push(...r.nodes);
  cursor = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (cursor);

const languages = {};
for (const r of repos) for (const e of r.languages.edges) languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;

const c = user.contributionsCollection;
await mkdir('profile/data', { recursive: true });
await writeFile('profile/data/github.json', JSON.stringify({
  login,
  days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays).map(d => ({ date: d.date, count: d.contributionCount })),
  total: c.contributionCalendar.totalContributions,
  commits: c.totalCommitContributions,
  prs: c.totalPullRequestContributions,
  issues: c.totalIssueContributions,
  stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
  repos: total,
  followers: user.followers.totalCount,
  languages,
  projects: repos
    .filter(r => r.name !== login)
    .slice(0, 4)
    .map(r => ({
      name: r.name,
      link: r.url,
      description: r.description || 'No description provided.',
      language: r.primaryLanguage?.name || '',
      tags: r.repositoryTopics.nodes.map(t => t.topic.name),
    })),
}, null, 2));
console.log('Saved profile/data/github.json for', login);
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const cfg = JSON.parse(await readFile('profile/config.json', 'utf8'));
const token = process.env.GITHUB_TOKEN;
const login = cfg.username || process.env.GITHUB_REPOSITORY_OWNER;
if (login) { // your GitHub avatar is used when there is no profile/photo.jpg
  const res = await fetch(`https://github.com/${login}.png?size=460`).catch(() => null);
  if (res?.ok) {
    await mkdir('profile/data', { recursive: true });
    await writeFile('profile/data/avatar.png', Buffer.from(await res.arrayBuffer()));
  }
}
if (!token || !login) {
  console.log(!token ? 'No GITHUB_TOKEN: skipping fetch.' : 'Set "username" in profile/config.json. Skipping fetch.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  return json.data;
}

const { user } = await gql(`query($login:String!){ user(login:$login){
  followers{ totalCount }
  contributionsCollection{
    totalCommitContributions totalPullRequestContributions totalIssueContributions
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
  }
}}`, { login });

const repos = [];
let cursor = null, total = 0;
do {
  const d = await gql(`query($login:String!,$cursor:String){ user(login:$login){
    repositories(first:100, after:$cursor, ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC){
      totalCount pageInfo{ hasNextPage endCursor }
      nodes{ stargazerCount languages(first:10){ edges{ size node{ name } } } }
    } } }`, { login, cursor });
  const r = d.user.repositories;
  total = r.totalCount; repos.push(...r.nodes);
  cursor = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (cursor);

const languages = {};
for (const r of repos) for (const e of r.languages.edges) languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;

const c = user.contributionsCollection;
await mkdir('profile/data', { recursive: true });
await writeFile('profile/data/github.json', JSON.stringify({
  login,
  days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays).map(d => ({ date: d.date, count: d.contributionCount })),
  total: c.contributionCalendar.totalContributions,
  commits: c.totalCommitContributions,
  prs: c.totalPullRequestContributions,
  issues: c.totalIssueContributions,
  stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
  repos: total,
  followers: user.followers.totalCount,
  languages,
}, null, 2));
console.log('Saved profile/data/github.json for', login);
