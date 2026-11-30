import { api } from './api.js';
import { formatDate, formatStatusLabel } from './feedView.js';
import { getState } from './store.js';

export function createModals({
  mapView,
  showToast,
  onAuthChanged,
  onIssuesChanged,
}) {
  const authModal = document.getElementById('auth-modal');
  const authForm = document.getElementById('auth-form');
  const authTitle = document.getElementById('auth-modal-title');
  const authNameGroup = document.getElementById('auth-name-group');
  const authNameInput = document.getElementById('auth-name');
  const authEmailInput = document.getElementById('auth-email');
  const authPasswordInput = document.getElementById('auth-password');
  const authSubmitBtn = document.getElementById('auth-submit-btn');
  const authErrorEl = document.getElementById('auth-error');
  const demoFillBox = document.getElementById('demo-fill-box');

  const issueFormModal = document.getElementById('issue-form-modal');
  const issueForm = document.getElementById('issue-form');
  const issueFormTitle = document.getElementById('issue-form-title');
  const issueFormSubmitBtn = document.getElementById('issue-form-submit-btn');
  const issueFormErrorEl = document.getElementById('issue-form-error');
  const issueTitleInput = document.getElementById('issue-title');
  const issueCategoryInput = document.getElementById('issue-category');
  const issueSeverityInput = document.getElementById('issue-severity');
  const issueNeighborhoodInput = document.getElementById('issue-neighborhood');
  const issueDescInput = document.getElementById('issue-description');
  const issueLatInput = document.getElementById('issue-lat');
  const issueLngInput = document.getElementById('issue-lng');

  const detailModal = document.getElementById('issue-detail-modal');
  const detailBadges = document.getElementById('detail-badges');
  const detailTitle = document.getElementById('detail-title');
  const detailMeta = document.getElementById('detail-meta');
  const detailDesc = document.getElementById('detail-description');
  const detailUpvoteBtn = document.getElementById('detail-upvote-btn');
  const detailUpvoteCount = document.getElementById('detail-upvote-count');
  const detailOwnerActions = document.getElementById('detail-owner-actions');
  const detailEditBtn = document.getElementById('detail-edit-btn');
  const detailDeleteBtn = document.getElementById('detail-delete-btn');
  const triageBox = document.getElementById('moderator-triage-box');
  const triageForm = document.getElementById('triage-form');
  const triageStatusSelect = document.getElementById('triage-status');
  const triageNoteInput = document.getElementById('triage-note');
  const triageErrorEl = document.getElementById('triage-error');
  const detailTimeline = document.getElementById('detail-timeline');

  let authMode = 'login';
  let editingIssueId = null;
  let activeDetailIssue = null;

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dialog = btn.closest('dialog');
      if (dialog?.open) dialog.close();
      mapView.clearPickerPin();
    });
  });

  function setAuthMode(mode) {
    authMode = mode;
    const isRegister = mode === 'register';
    authTitle.textContent = isRegister ? 'Create Citizen Account' : 'Sign In to CivicPulse';
    authSubmitBtn.textContent = isRegister ? 'Create Account' : 'Sign In';
    authNameGroup.hidden = !isRegister;
    authNameInput.required = isRegister;
    authErrorEl.hidden = true;

    document.getElementById('auth-tab-login').classList.toggle('is-active', !isRegister);
    document.getElementById('auth-tab-register').classList.toggle('is-active', isRegister);
  }

  function openAuth(mode = 'login') {
    setAuthMode(mode);
    demoFillBox.hidden = !getState().config.demoMode;
    authModal.showModal();
  }

  document.getElementById('auth-tab-login').addEventListener('click', () => setAuthMode('login'));
  document
    .getElementById('auth-tab-register')
    .addEventListener('click', () => setAuthMode('register'));

  document.getElementById('fill-citizen-btn').addEventListener('click', () => {
    setAuthMode('login');
    authEmailInput.value = 'amina.citizen@civicpulse.ba';
    authPasswordInput.value = 'Citizen123!';
  });

  document.getElementById('fill-moderator-btn').addEventListener('click', () => {
    setAuthMode('login');
    authEmailInput.value = 'moderator@civicpulse.ba';
    authPasswordInput.value = 'Moderator123!';
  });

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authErrorEl.hidden = true;
    authSubmitBtn.disabled = true;

    try {
      const payload = {
        email: authEmailInput.value,
        password: authPasswordInput.value,
        ...(authMode === 'register' ? { name: authNameInput.value } : {}),
      };
      const { user } =
        authMode === 'register' ? await api.register(payload) : await api.login(payload);
      authForm.reset();
      authModal.close();
      showToast(`Signed in as ${user.name}`);
      await onAuthChanged(user);
    } catch (err) {
      authErrorEl.textContent = err.message;
      authErrorEl.hidden = false;
    } finally {
      authSubmitBtn.disabled = false;
    }
  });

  function openIssueForm(issue = null) {
    if (!getState().user) {
      showToast('Please sign in to report an issue');
      openAuth('login');
      return;
    }

    issueFormErrorEl.hidden = true;
    if (issue) {
      editingIssueId = issue.id;
      issueFormTitle.textContent = 'Edit Civic Issue';
      issueFormSubmitBtn.textContent = 'Save Changes';
      issueTitleInput.value = issue.title;
      issueCategoryInput.value = issue.category;
      issueSeverityInput.value = issue.severity;
      issueNeighborhoodInput.value = issue.neighborhood;
      issueDescInput.value = issue.description;
      issueLatInput.value = String(issue.latitude);
      issueLngInput.value = String(issue.longitude);
    } else {
      editingIssueId = null;
      issueForm.reset();
      issueFormTitle.textContent = 'Report a Civic Issue';
      issueFormSubmitBtn.textContent = 'Submit Report';
      const { city } = getState().config;
      issueLatInput.value = String(city.lat);
      issueLngInput.value = String(city.lng);
    }
    issueFormModal.showModal();
  }

  document.getElementById('pick-on-map-btn').addEventListener('click', () => {
    issueFormModal.close();
    const workspace = document.getElementById('main-workspace');
    if (workspace) workspace.dataset.mobileView = 'map';
    mapView.invalidateSize();
    mapView.startPicking();
  });

  function resumeFormWithCoordinate({ lat, lng }) {
    issueLatInput.value = String(lat);
    issueLngInput.value = String(lng);
    issueFormModal.showModal();
  }

  issueForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    issueFormErrorEl.hidden = true;
    issueFormSubmitBtn.disabled = true;

    const payload = {
      title: issueTitleInput.value,
      category: issueCategoryInput.value,
      severity: issueSeverityInput.value,
      neighborhood: issueNeighborhoodInput.value,
      description: issueDescInput.value,
      latitude: Number.parseFloat(issueLatInput.value),
      longitude: Number.parseFloat(issueLngInput.value),
    };

    try {
      if (editingIssueId) {
        await api.updateIssue(editingIssueId, payload);
        showToast('Issue updated');
      } else {
        await api.createIssue(payload);
        showToast('Civic issue submitted');
      }
      issueFormModal.close();
      mapView.clearPickerPin();
      await onIssuesChanged();
    } catch (err) {
      const detailMsg = err.details?.[0]?.message;
      issueFormErrorEl.textContent = detailMsg || err.message;
      issueFormErrorEl.hidden = false;
    } finally {
      issueFormSubmitBtn.disabled = false;
    }
  });

  function renderDetail(issue) {
    activeDetailIssue = issue;
    const { user, config } = getState();

    detailBadges.replaceChildren();
    const statusBadge = document.createElement('span');
    statusBadge.className = `badge badge--${issue.status}`;
    statusBadge.textContent = formatStatusLabel(issue.status);

    const catBadge = document.createElement('span');
    catBadge.className = 'badge badge--neutral';
    catBadge.textContent = issue.category;

    const sevBadge = document.createElement('span');
    sevBadge.className = 'badge badge--neutral';
    sevBadge.textContent = `Severity: ${issue.severity}`;

    detailBadges.append(statusBadge, catBadge, sevBadge);

    detailTitle.textContent = issue.title;
    detailMeta.textContent = `${issue.neighborhood} (${issue.latitude.toFixed(4)}, ${issue.longitude.toFixed(
      4
    )}) • Reported by ${issue.reporterName} on ${formatDate(issue.createdAt)}`;
    detailDesc.textContent = issue.description;

    detailUpvoteCount.textContent = String(issue.upvoteCount);
    detailUpvoteBtn.classList.toggle('is-upvoted', issue.hasUpvoted);

    const canModify = user && (user.id === issue.reporterId || user.role === 'moderator');
    detailOwnerActions.hidden = !canModify;

    const allowedNext = config.taxonomy.allowedTransitions?.[issue.status] || [];
    const isModerator = user?.role === 'moderator' && allowedNext.length > 0;
    triageBox.hidden = !isModerator;
    triageErrorEl.hidden = true;
    triageNoteInput.value = '';

    if (isModerator) {
      triageStatusSelect.replaceChildren();
      for (const status of allowedNext) {
        const option = document.createElement('option');
        option.value = status;
        option.textContent = formatStatusLabel(status);
        triageStatusSelect.appendChild(option);
      }
    }

    detailTimeline.replaceChildren();
    for (const entry of issue.statusHistory || []) {
      const li = document.createElement('li');
      li.className = 'timeline__item';

      const header = document.createElement('div');
      header.className = 'timeline__header';
      header.textContent = entry.fromStatus
        ? `${formatStatusLabel(entry.fromStatus)} → ${formatStatusLabel(entry.toStatus)}`
        : `Reported as ${formatStatusLabel(entry.toStatus)}`;

      const meta = document.createElement('div');
      meta.className = 'timeline__meta';
      meta.textContent = `${entry.changedBy.name} (${entry.changedBy.role}) • ${formatDate(
        entry.createdAt
      )}`;

      li.append(header, meta);
      if (entry.note) {
        const note = document.createElement('p');
        note.className = 'timeline__note';
        note.textContent = entry.note;
        li.appendChild(note);
      }
      detailTimeline.appendChild(li);
    }
  }

  async function openDetail(issueId) {
    try {
      const { issue } = await api.getIssue(issueId);
      renderDetail(issue);
      detailModal.showModal();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  detailUpvoteBtn.addEventListener('click', async () => {
    if (!activeDetailIssue) return;
    if (!getState().user) {
      detailModal.close();
      openAuth('login');
      return;
    }
    try {
      const result = await api.toggleUpvote(activeDetailIssue.id);
      activeDetailIssue.upvoteCount = result.upvoteCount;
      activeDetailIssue.hasUpvoted = result.hasUpvoted;
      renderDetail(activeDetailIssue);
      await onIssuesChanged();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  detailEditBtn.addEventListener('click', () => {
    if (!activeDetailIssue) return;
    const issueToEdit = activeDetailIssue;
    detailModal.close();
    openIssueForm(issueToEdit);
  });

  detailDeleteBtn.addEventListener('click', async () => {
    if (!activeDetailIssue) return;
    try {
      await api.deleteIssue(activeDetailIssue.id);
      detailModal.close();
      showToast('Issue deleted');
      await onIssuesChanged();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  triageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeDetailIssue) return;
    triageErrorEl.hidden = true;
    try {
      const { issue } = await api.transitionStatus(activeDetailIssue.id, {
        status: triageStatusSelect.value,
        note: triageNoteInput.value.trim() || undefined,
      });
      renderDetail(issue);
      showToast(`Status updated to ${formatStatusLabel(issue.status)}`);
      await onIssuesChanged();
    } catch (err) {
      triageErrorEl.textContent = err.message;
      triageErrorEl.hidden = false;
    }
  });

  return {
    openAuth,
    openIssueForm,
    openDetail,
    resumeFormWithCoordinate,
  };
}
