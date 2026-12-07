import { readFileSync, writeFileSync } from 'node:fs';

const readmePath = new URL('../README.md', import.meta.url);
const startMarker = '<!-- github-activity:start -->';
const endMarker = '<!-- github-activity:end -->';
const readme = readFileSync(readmePath, 'utf8');
const newline = readme.includes('\r\n') ? '\r\n' : '\n';
const lines = readme.split(/\r?\n/);
const start = lines.indexOf(startMarker);
const end = lines.indexOf(endMarker);

if (
  start < 0 || end <= start ||
  lines.lastIndexOf(startMarker) !== start || lines.lastIndexOf(endMarker) !== end
) {
  throw new Error('README.md must contain one pair of GitHub activity markers in order.');
}

if (!lines.some((line) => /^#\s+\S/.test(line))) {
  throw new Error('README.md must contain a profile title.');
}

const [operation, dataPath, profileRepo] = process.argv.slice(2);
if (operation === '--check') {
  readFileSync(new URL('../assets/profile-header.svg', import.meta.url));
  console.log('Profile title, activity markers, and header asset verified.');
} else if (operation === '--refresh' && dataPath && profileRepo) {
  const pages = JSON.parse(readFileSync(dataPath, 'utf8'));
  if (!Array.isArray(pages) || !pages.every(Array.isArray)) {
    throw new Error('Expected paginated repository data from the GitHub API.');
  }

  const repositories = pages.flat().filter((repo) =>
    repo.private === false && repo.fork === false && repo.archived === false &&
    repo.full_name.toLowerCase() !== profileRepo.toLowerCase()
  );
  const recent = repositories.filter((repo) => repo.pushed_at).slice(0, 5);
  const [owner] = profileRepo.split('/');
  const countLabel = repositories.length === 1 ? 'repository' : 'repositories';
  const summary = [
    `**${repositories.length}** active public ${countLabel} (excluding forks and this profile).`,
    '',
    ...recent.map((repo) => {
      const name = repo.name.replaceAll('_', '\\_');
      return `- [${name}](${repo.html_url}) · last push ${repo.pushed_at.slice(0, 10)}`;
    }),
    '',
    `[Browse all repositories](https://github.com/${owner}?tab=repositories)`,
  ];

  const updated = [
    ...lines.slice(0, start + 1),
    '',
    ...summary,
    '',
    ...lines.slice(end),
  ].join(newline);

  if (updated !== readme) {
    writeFileSync(readmePath, updated);
  }
} else {
  throw new Error('Use --check or --refresh <repository-data.json> <owner/profile-repo>.');
}
