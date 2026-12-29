const host = document.querySelector('#release-timeline-list');
const number = new Intl.NumberFormat('en-US');
const date = new Intl.DateTimeFormat('en-GB', {dateStyle:'medium', timeZone:'UTC'});
const repo = 'https://github.com/rsvora-bit/Tideland';
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(text, href) {
  const node = element('a', text);
  node.href = href;
  return node;
}
try {
  const response = await fetch('./data/release-timeline.json');
  if (!response.ok) throw new Error('Timeline unavailable');
  const data = await response.json();
  const fragment = document.createDocumentFragment();
  for (const release of [...data.releases].reverse()) {
    if (!/^v\d+\.\d+\.\d+$/.test(release.version) || !/^v\d+\.\d+\.\d+$/.test(release.previousTag) || !Number.isInteger(release.pullRequest)) continue;
    const details = element('details', '', 'release-timeline-entry');
    const summary = element('summary', release.version + ' · ' + release.title + ' · ' + date.format(new Date(release.published + 'T00:00:00Z')));
    details.append(summary);
    const stats = element('p', number.format(release.commits) + ' commits · ' + number.format(release.activeCommitDays) + ' active commit days · +' + number.format(release.additions) + ' / −' + number.format(release.deletions) + ' lines in PR');
    const links = element('p');
    links.append(link('Release', repo + '/releases/tag/' + release.version), ' · ', link('Pull request #' + release.pullRequest, repo + '/pull/' + release.pullRequest), ' · ', link('Commit comparison', repo + '/compare/' + release.previousTag + '...' + release.version));
    details.append(stats, links);
    fragment.append(details);
  }
  if (fragment.childNodes.length) host.replaceChildren(fragment);
} catch (error) {
  console.warn('Release timeline unavailable', error);
}
