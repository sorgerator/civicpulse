import { api } from './api.js';
import { renderAnalytics, renderAuthBar, renderFeed } from './feedView.js';
import { createMapView } from './mapView.js';
import { createModals } from './modals.js';
import { getState, setState, subscribe } from './store.js';

function showToast(message, isError = false) {
  const region = document.getElementById('toast-region');
  const toast = document.createElement('div');
  toast.className = `toast${isError ? ' toast--error' : ''}`;
  toast.textContent = message;
  region.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

function initTheme() {
  const saved = localStorage.getItem('civicpulse_theme') || 'light';
  document.documentElement.dataset.theme = saved;
  const icon = document.getElementById('theme-toggle-icon');
  if (icon) icon.textContent = saved === 'dark' ? '☀' : '☾';

  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('civicpulse_theme', next);
    if (icon) icon.textContent = next === 'dark' ? '☀' : '☾';
  });
}

async function refreshIssuesAndAnalytics() {
  setState({ loading: true });
  try {
    const [issuesRes, analyticsRes] = await Promise.all([
      api.listIssues(getState().filters),
      api.getAnalytics(),
    ]);
    setState({
      issues: issuesRes.items,
      pagination: {
        total: issuesRes.total,
        limit: issuesRes.limit,
        offset: issuesRes.offset,
      },
      analytics: analyticsRes,
      loading: false,
    });
  } catch (err) {
    setState({ loading: false });
    showToast(err.message, true);
  }
}

let modals;
const mapView = createMapView({
  onSelectIssue: (issueId) => {
    setState({ selectedIssueId: issueId });
    modals.openDetail(issueId);
  },
  onPickCoordinate: (coords) => {
    modals.resumeFormWithCoordinate(coords);
  },
});

modals = createModals({
  mapView,
  showToast,
  onAuthChanged: async (user) => {
    setState({ user });
    await refreshIssuesAndAnalytics();
  },
  onIssuesChanged: refreshIssuesAndAnalytics,
});

async function handleLogout() {
  try {
    await api.logout();
    setState({ user: null });
    showToast('Signed out');
    await refreshIssuesAndAnalytics();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function handleQuickUpvote(issueId) {
  if (!getState().user) {
    showToast('Sign in to upvote civic issues');
    modals.openAuth('login');
    return;
  }
  try {
    await api.toggleUpvote(issueId);
    await refreshIssuesAndAnalytics();
  } catch (err) {
    showToast(err.message, true);
  }
}

function wireControls() {
  document
    .getElementById('report-issue-btn')
    .addEventListener('click', () => modals.openIssueForm(null));

  document.getElementById('cancel-pick-btn').addEventListener('click', () => {
    mapView.stopPicking();
    mapView.clearPickerPin();
  });

  // Mobile Feed / Map switcher
  document.querySelectorAll('.mobile-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const view = tab.dataset.view;
      document.getElementById('main-workspace').dataset.mobileView = view;
      document.querySelectorAll('.mobile-tab').forEach((btn) => {
        const active = btn.dataset.view === view;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      if (view === 'map') {
        mapView.invalidateSize();
      }
    });
  });

  // Filters
  const qInput = document.getElementById('filter-q');
  const statusSelect = document.getElementById('filter-status');
  const categorySelect = document.getElementById('filter-category');
  const severitySelect = document.getElementById('filter-severity');
  const sortSelect = document.getElementById('filter-sort');

  let searchTimer = null;
  qInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      setState((prev) => ({
        ...prev,
        filters: { ...prev.filters, q: qInput.value.trim(), offset: 0 },
      }));
      refreshIssuesAndAnalytics();
    }, 250);
  });

  [
    [statusSelect, 'status'],
    [categorySelect, 'category'],
    [severitySelect, 'severity'],
    [sortSelect, 'sort'],
  ].forEach(([el, key]) => {
    el.addEventListener('change', () => {
      setState((prev) => ({
        ...prev,
        filters: { ...prev.filters, [key]: el.value, offset: 0 },
      }));
      refreshIssuesAndAnalytics();
    });
  });

  document.getElementById('clear-filters-btn').addEventListener('click', () => {
    qInput.value = '';
    statusSelect.value = '';
    categorySelect.value = '';
    severitySelect.value = '';
    sortSelect.value = 'newest';
    setState((prev) => ({
      ...prev,
      filters: {
        ...prev.filters,
        q: '',
        status: '',
        category: '',
        severity: '',
        sort: 'newest',
        offset: 0,
      },
    }));
    refreshIssuesAndAnalytics();
  });

  document.getElementById('prev-page-btn').addEventListener('click', () => {
    const { filters } = getState();
    setState((prev) => ({
      ...prev,
      filters: { ...prev.filters, offset: Math.max(0, filters.offset - filters.limit) },
    }));
    refreshIssuesAndAnalytics();
  });

  document.getElementById('next-page-btn').addEventListener('click', () => {
    const { filters } = getState();
    setState((prev) => ({
      ...prev,
      filters: { ...prev.filters, offset: filters.offset + filters.limit },
    }));
    refreshIssuesAndAnalytics();
  });
}

subscribe((state) => {
  renderAuthBar(state.user, {
    onOpenAuth: (mode) => modals.openAuth(mode),
    onLogout: handleLogout,
  });
  renderAnalytics(state.analytics);
  renderFeed(state, {
    onSelectIssue: (id) => {
      setState({ selectedIssueId: id });
      const issue = state.issues.find((item) => item.id === id);
      mapView.focusIssue(issue);
      modals.openDetail(id);
    },
    onToggleUpvote: handleQuickUpvote,
  });
  mapView.renderMarkers(state.issues, state.selectedIssueId);
});

async function bootstrap() {
  initTheme();
  wireControls();

  const [configRes, meRes] = await Promise.allSettled([api.getConfig(), api.getMe()]);
  const cfg = configRes.status === 'fulfilled' ? configRes.value : getState().config;
  const user = meRes.status === 'fulfilled' ? meRes.value.user : null;

  document.getElementById('city-badge').textContent = cfg.city.name;
  setState({ config: cfg, user });
  mapView.init(cfg.city);

  await refreshIssuesAndAnalytics();
}

bootstrap();
