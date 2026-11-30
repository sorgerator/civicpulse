const STATUS_LABELS = {
  open: 'Open',
  acknowledged: 'Acknowledged',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

export function formatStatusLabel(status) {
  return STATUS_LABELS[status] || status;
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function createBadge(text, variantClass) {
  const span = document.createElement('span');
  span.className = `badge ${variantClass}`;
  span.textContent = text;
  return span;
}

export function renderAnalytics(analytics) {
  const totalEl = document.getElementById('kpi-total');
  const activeEl = document.getElementById('kpi-active');
  const resolvedEl = document.getElementById('kpi-resolved');
  const avgEl = document.getElementById('kpi-avg-hours');
  const catContainer = document.getElementById('category-summary');

  if (!analytics) return;

  const { totals, avgResolutionHours, byCategory } = analytics;
  const activeCount = totals.open + totals.acknowledged + totals.in_progress;

  totalEl.textContent = String(totals.all);
  activeEl.textContent = String(activeCount);
  resolvedEl.textContent = String(totals.resolved);
  avgEl.textContent = avgResolutionHours !== null ? `${avgResolutionHours}h` : 'N/A';

  catContainer.replaceChildren();
  for (const item of byCategory.slice(0, 5)) {
    const pill = document.createElement('span');
    pill.className = 'cat-pill';
    pill.textContent = `${item.category}: ${item.total} (${item.active} active)`;
    catContainer.appendChild(pill);
  }
}

export function renderAuthBar(user, { onOpenAuth, onLogout }) {
  const container = document.getElementById('auth-controls');
  container.replaceChildren();

  if (!user) {
    const loginBtn = document.createElement('button');
    loginBtn.type = 'button';
    loginBtn.className = 'btn btn--secondary';
    loginBtn.textContent = 'Sign In';
    loginBtn.addEventListener('click', () => onOpenAuth('login'));

    const regBtn = document.createElement('button');
    regBtn.type = 'button';
    regBtn.className = 'btn btn--ghost';
    regBtn.textContent = 'Register';
    regBtn.addEventListener('click', () => onOpenAuth('register'));

    container.append(loginBtn, regBtn);
    return;
  }

  const chip = document.createElement('span');
  chip.className = 'user-chip';
  const nameSpan = document.createElement('span');
  nameSpan.textContent = user.name;
  const roleTag = document.createElement('span');
  roleTag.className = 'role-tag';
  roleTag.textContent = user.role;
  chip.append(nameSpan, roleTag);

  const logoutBtn = document.createElement('button');
  logoutBtn.type = 'button';
  logoutBtn.className = 'btn btn--ghost btn--sm';
  logoutBtn.textContent = 'Sign Out';
  logoutBtn.addEventListener('click', onLogout);

  container.append(chip, logoutBtn);
}

export function renderFeed(state, { onSelectIssue, onToggleUpvote }) {
  const listEl = document.getElementById('issue-list');
  const countEl = document.getElementById('feed-count');
  const paginationEl = document.getElementById('feed-pagination');
  const pageIndicatorEl = document.getElementById('page-indicator');
  const prevBtn = document.getElementById('prev-page-btn');
  const nextBtn = document.getElementById('next-page-btn');

  listEl.replaceChildren();

  if (state.loading) {
    countEl.textContent = 'Loading civic issues...';
    paginationEl.hidden = true;
    return;
  }

  const { issues, pagination, selectedIssueId } = state;
  countEl.textContent = `Showing ${issues.length} of ${pagination.total} reports`;

  if (issues.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'No civic issues match your current filters.';
    listEl.appendChild(empty);
    paginationEl.hidden = true;
    return;
  }

  for (const issue of issues) {
    const li = document.createElement('li');
    li.className = `issue-card${issue.id === selectedIssueId ? ' is-selected' : ''}`;
    li.tabIndex = 0;

    li.addEventListener('click', () => onSelectIssue(issue.id));
    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectIssue(issue.id);
      }
    });

    const top = document.createElement('div');
    top.className = 'issue-card__top';

    const left = document.createElement('div');
    const badges = document.createElement('div');
    badges.className = 'badge-row';
    badges.append(
      createBadge(formatStatusLabel(issue.status), `badge--${issue.status}`),
      createBadge(issue.category, 'badge--neutral'),
      createBadge(
        issue.severity,
        issue.severity === 'critical' || issue.severity === 'high'
          ? `badge--${issue.severity}`
          : 'badge--neutral'
      )
    );

    const title = document.createElement('h3');
    title.className = 'issue-card__title';
    title.textContent = issue.title;
    left.append(badges, title);

    const upvoteBtn = document.createElement('button');
    upvoteBtn.type = 'button';
    upvoteBtn.className = `upvote-btn${issue.hasUpvoted ? ' is-upvoted' : ''}`;
    upvoteBtn.setAttribute('aria-label', `Upvote ${issue.title}`);
    upvoteBtn.textContent = `▲ ${issue.upvoteCount}`;
    upvoteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onToggleUpvote(issue.id);
    });

    top.append(left, upvoteBtn);

    const desc = document.createElement('p');
    desc.className = 'issue-card__desc';
    desc.textContent = issue.description;

    const footer = document.createElement('div');
    footer.className = 'issue-card__footer';
    const loc = document.createElement('span');
    loc.textContent = `${issue.neighborhood} • by ${issue.reporterName}`;
    const date = document.createElement('span');
    date.textContent = formatDate(issue.createdAt);
    footer.append(loc, date);

    li.append(top, desc, footer);
    listEl.appendChild(li);
  }

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit));
  const currentPage = Math.floor(pagination.offset / pagination.limit) + 1;
  paginationEl.hidden = totalPages <= 1;
  pageIndicatorEl.textContent = `Page ${currentPage} of ${totalPages}`;
  prevBtn.disabled = pagination.offset <= 0;
  nextBtn.disabled = pagination.offset + pagination.limit >= pagination.total;
}
