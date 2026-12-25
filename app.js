const app = document.querySelector('#app');
const API_BASE = import.meta.env.DEV
    ? ''
    : 'https://project-flow-api-qwgx.onrender.com';
const state = {
    token: localStorage.getItem('pfm-token') || '',
    email: localStorage.getItem('pfm-email') || '',
    page: 'home',
    selectedProject: '',
    selectedCategory: '',
    selectedGroup: '',
    projects: [],
    tasks: [],
    groups: [],
    categories: [],
    authMode: 'login',
    installPrompt: null,
    theme: localStorage.getItem('pfm-theme') || 'light'
};
function applyTheme() {
    document.body.dataset.theme = state.theme;
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
            'content',
            state.theme === 'dark' ? '#171923' : '#f7f8fc'
        );
}
function bindThemeButton() {
    const button = document.querySelector('[data-theme-toggle]');
    if (!button) return;
    button.textContent =
        state.theme === 'dark' ? '☀️' : '🌙';
    button.setAttribute(
        'aria-label',
        state.theme === 'dark'
            ? 'Activer le thème clair'
            : 'Activer le thème sombre'
    );
    button.title = button.getAttribute('aria-label');
    button.onclick = () => {
        state.theme =
            state.theme === 'dark' ? 'light' : 'dark';
        localStorage.setItem('pfm-theme', state.theme);
        applyTheme();
        bindThemeButton();
    };
}
applyTheme();
const meta = {
    projects: {
        label: 'Projet',
        plural: 'Projets',
        icon: '◈',
        path: '/projects',
        fields: [
            'id',
            'name',
            'description',
            'categoryId'
        ]
    },
    tasks: {
        label: 'Tâche',
        plural: 'Tâches',
        icon: '✓',
        path: '/tasks',
        fields: [
            'id',
            'name',
            'description',
            'projectId'
        ]
    },
    groups: {
        label: 'Groupe',
        plural: 'Groupes',
        icon: '◎',
        path: '/groups',
        fields: [
            'id',
            'name',
            'description'
        ]
    },
    categories: {
        label: 'Catégorie',
        plural: 'Catégories',
        icon: '◇',
        path: '/categories',
        fields: [
            'id',
            'name',
            'description',
            'groupId'
        ]
    }
};
const esc = value =>
    String(value ?? '').replace(
        /[&<>"']/g,
        ch => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch])
    );
const asList = value =>
    Array.isArray(value)
        ? value
        : (value?.content || value?.items || []);
function sameId(a, b) {
    return String(a) === String(b);
}
function toast(message, bad = false) {
    const el = document.createElement('div');
    el.className = `
    toast align-items-center border-0
    ${bad ? 'text-bg-danger' : 'text-bg-dark'}
  `;
    el.role = 'status';
    el.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">
        ${esc(message)}
      </div>
      <button
        type="button"
        class="btn-close btn-close-white me-2 m-auto"
        data-bs-dismiss="toast"
        aria-label="Fermer">
      </button>
    </div>
  `;
    document.querySelector('#toast-area').append(el);
    const instance = new bootstrap.Toast(el, {
        delay: 3500
    });
    instance.show();
    el.addEventListener(
        'hidden.bs.toast',
        () => el.remove()
    );
}
async function request(path, options = {}) {
    const headers = {
        Accept: 'application/json',
        ...(options.body
            ? { 'Content-Type': 'application/json' }
            : {}),
        ...(state.token
            ? { Authorization: `Bearer ${state.token}` }
            : {}),
        ...options.headers
    };
    let response;
    try {
        response = await fetch(
            `${API_BASE}/api/v1${path}`,
            {
                ...options,
                headers
            }
        );
    } catch {
        throw new Error(
            `Impossible de joindre l’API à ${
                API_BASE || 'localhost:8080'
            }. Vérifiez le réseau et l’autorisation CORS du backend pour https://projectflow.doasp.net.`
        );
    }
    if (!response.ok) {
        let detail = '';
        try {
            const body = await response.json();
            detail =
                body.detail ||
                body.message ||
                body.error ||
                '';
        } catch {}
        if (response.status === 401) {
            state.token = '';
            localStorage.removeItem('pfm-token');
        }
        throw new Error(
            detail
                ? `HTTP ${response.status} — ${detail}`
                : `Réponse de l’API : HTTP ${response.status}.`
        );
    }
    if (response.status === 204) return null;
    return response.json();
}
function authView() {
    const registering =
        state.authMode === 'register';
    app.innerHTML = `
    <main class="auth-wrap">
      <section class="card auth-card">
        <div class="d-flex justify-content-between align-items-center">
          <div class="brand">
            <span class="brand-mark">P</span>
            <span>Project Flow</span>
          </div>
          <div class="auth-actions">
            <button
              class="theme-button"
              data-theme-toggle>
            </button>
            <button
              id="install-app"
              class="install-button">
              Installer
            </button>
          </div>
        </div>
        <h1 class="auth-title">
          ${
        registering
            ? 'Créer mon compte'
            : 'Bon retour'
    }
          <span class="text-primary">.</span>
        </h1>
        <p class="auth-desc">
          ${
        registering
            ? 'Rejoignez votre espace de travail.'
            : 'Retrouvez vos projets et vos tâches.'
    }
        </p>
        <div
          id="auth-error"
          class="error-box mb-3 d-none"
          role="alert">
        </div>
        <form id="auth-form" class="d-grid gap-3">
          <div>
            <label
              class="form-label"
              for="auth-email">
              Adresse e-mail
            </label>
            <input
              class="form-control"
              id="auth-email"
              type="email"
              autocomplete="email"
              required
              placeholder="vous@exemple.com">
          </div>
          <div>
            <label
              class="form-label"
              for="auth-password">
              Mot de passe
            </label>
            <input
              class="form-control"
              id="auth-password"
              type="password"
              autocomplete="${
        registering
            ? 'new-password'
            : 'current-password'
    }"
              required
              minlength="${registering ? '12' : '1'}"
              placeholder="${
        registering
            ? '12 caractères minimum'
            : 'Votre mot de passe'
    }">
          </div>
          <button
            class="btn btn-primary"
            type="submit">
            ${
        registering
            ? 'Créer mon compte'
            : 'Se connecter'
    }
          </button>
        </form>
        <div class="auth-switch">
          ${
        registering
            ? 'Vous avez déjà un compte ?'
            : 'Pas encore de compte ?'
    }
          <button
            class="btn btn-link p-0 text-decoration-none"
            id="auth-toggle">
            ${
        registering
            ? 'Se connecter'
            : 'Créer un compte'
    }
          </button>
        </div>
        <p class="small text-secondary text-center mt-4 mb-0">
          Connexion sécurisée à Project Flow API
        </p>
      </section>
    </main>
  `;
    bindThemeButton();
    bindInstallButton();
    document.querySelector('#auth-toggle').onclick = () => {
        state.authMode =
            registering ? 'login' : 'register';
        authView();
    };
    document.querySelector('#auth-form').onsubmit =
        async event => {
            event.preventDefault();
            const button =
                event.currentTarget.querySelector(
                    'button[type=submit]'
                );
            button.disabled = true;
            button.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2"></span>
        Connexion…
      `;
            const email =
                document.querySelector('#auth-email')
                    .value.trim();
            const password =
                document.querySelector('#auth-password')
                    .value;
            try {
                const data = await request(
                    `/auth/${registering ? 'register' : 'login'}`,
                    {
                        method: 'POST',
                        body: JSON.stringify({
                            email,
                            password
                        })
                    }
                );
                state.token = data.token;
                state.email = email;
                localStorage.setItem(
                    'pfm-token',
                    data.token
                );
                localStorage.setItem(
                    'pfm-email',
                    email
                );
                await loadData();
            } catch (error) {
                const box =
                    document.querySelector('#auth-error');
                box.textContent = error.message;
                box.classList.remove('d-none');
                button.disabled = false;
                button.textContent =
                    registering
                        ? 'Créer mon compte'
                        : 'Se connecter';
            }
        };
}
async function loadData() {
    app.innerHTML = `
    <main class="app-shell">
      <div class="d-flex justify-content-center py-5">
        <div
          class="spinner-border text-primary"
          role="status">
          <span class="visually-hidden">
            Chargement
          </span>
        </div>
      </div>
    </main>
  `;
    try {
        const [
            projects,
            tasks,
            groups,
            categories
        ] = await Promise.all(
            [
                'projects',
                'tasks',
                'groups',
                'categories'
            ].map(key =>
                request(
                    `${meta[key].path}?page=0&size=100&sort=id,desc`
                )
            )
        );
        state.projects = asList(projects);
        state.tasks = asList(tasks);
        state.groups = asList(groups);
        state.categories = asList(categories);
        renderShell();
    } catch (error) {
        if (!state.token) return authView();
        renderShell(error.message);
    }
}
function card(kind, item) {
    const info = meta[kind];
    const relation =
        kind === 'tasks'
            ? state.projects.find(
                x => sameId(x.id, item.projectId)
            )?.name
            : kind === 'projects'
                ? state.categories.find(
                    x => sameId(x.id, item.categoryId)
                )?.name
                : kind === 'categories'
                    ? state.groups.find(
                        x => sameId(x.id, item.groupId)
                    )?.name
                    : '';
    return `
    <article class="item-card">
      <div class="item-glyph">
        ${info.icon}
      </div>
      <div class="item-body">
        <h3>
          ${esc(
        item.name ||
        `${info.label} ${item.id}`
    )}
        </h3>
        <p>
          ${esc(
        item.description ||
        'Aucune description'
    )}
        </p>
        <div class="item-meta">
          ${
        relation
            ? `${esc(relation)} · `
            : ''
    }
          ID ${esc(item.id)}
        </div>
      </div>
      <div class="item-actions">
        <button
          class="icon-btn"
          data-edit="${kind}"
          data-id="${esc(item.id)}"
          aria-label="Modifier">
          ✎
        </button>
        <button
          class="icon-btn"
          data-delete="${kind}"
          data-id="${esc(item.id)}"
          aria-label="Supprimer">
          ×
        </button>
      </div>
    </article>
  `;
}
function listSection(kind, items, limit = 4) {
    const info = meta[kind];
    const filtered = items.slice(0, limit);
    return `
    <div class="section-head">
      <h2>${info.plural}</h2>
      <button
        class="btn btn-sm btn-primary"
        data-new="${kind}">
        + Ajouter
      </button>
    </div>
    ${
        filtered.length
            ? `
          <div class="item-list">
            ${filtered
                .map(item => card(kind, item))
                .join('')}
          </div>
        `
            : `
          <div class="empty-state">
            <strong>
              Aucun élément pour le moment
            </strong>
            Ajoutez votre premier
            ${info.label.toLowerCase()}.
          </div>
        `
    }
  `;
}
function renderHomeStatistics() {
    const byProject = state.projects.map(project => ({
        name: project.name,
        tasks: state.tasks.filter(task => sameId(task.projectId, project.id)).length
    }));
    const byCategory = state.categories.map(category => {
        const projects = state.projects.filter(project =>
            sameId(project.categoryId, category.id));
        return {
            name: category.name,
            tasks: state.tasks.filter(task =>
                projects.some(project => sameId(project.id, task.projectId))).length,
            projects: projects.length
        };
    });
    const byGroup = state.groups.map(group => {
        const categories = state.categories.filter(category =>
            sameId(category.groupId, group.id));
        const projects = state.projects.filter(project =>
            categories.some(category => sameId(category.id, project.categoryId)));
        return {
            name: group.name,
            tasks: state.tasks.filter(task =>
                projects.some(project => sameId(project.id, task.projectId))).length,
            projects: projects.length,
            categories: categories.length
        };
    });
    const section = (title, rows) => `
    <section class="mb-4">
      <h3 class="h5 mb-3">${esc(title)}</h3>
      ${rows.length ? `<div class="item-list">
        ${rows.map(item => `<div class="item-card">
          <div class="item-body"><strong>${esc(item.name)}</strong></div>
          <div class="d-flex flex-wrap gap-2 justify-content-end">
            <span class="badge text-bg-primary">${item.tasks} ${item.tasks > 1 ? 'tâches' : 'tâche'}</span>
            ${item.projects !== undefined ? `<span class="badge text-bg-success">${item.projects} ${item.projects > 1 ? 'projets' : 'projet'}</span>` : ''}
            ${item.categories !== undefined ? `<span class="badge text-bg-warning">${item.categories} ${item.categories > 1 ? 'catégories' : 'catégorie'}</span>` : ''}
          </div>
        </div>`).join('')}
      </div>` : '<p class="text-secondary">Aucune donnée.</p>'}
    </section>`;
    return `<h1 class="h4 mb-4">Statistiques</h1>
    ${section('Par projet', byProject)}
    ${section('Par catégorie', byCategory)}
    ${section('Par groupe', byGroup)}`;
}
function renderTasksPage() {
    const filteredTasks =
        state.selectedProject === ''
            ? state.tasks
            : state.tasks.filter(task =>
                sameId(
                    task.projectId,
                    state.selectedProject
                )
            );
    return `
    <div class="mb-3">
      <label
        class="form-label fw-bold"
        for="projectFilter">
        Filtrer par projet
      </label>
      <select
        class="form-select"
        id="projectFilter">
        <option value="">
          Tous les projets
        </option>
        ${state.projects.map(project => `
          <option
            value="${esc(project.id)}"
            ${
        sameId(
            state.selectedProject,
            project.id
        )
            ? 'selected'
            : ''
    }>
            ${esc(project.name)}
          </option>
        `).join('')}
      </select>
    </div>
    <div class="alert alert-info" role="status">
      Nombre de tâches :
      <strong>
        ${filteredTasks.length}
      </strong>
    </div>
    ${listSection(
        'tasks',
        filteredTasks,
        filteredTasks.length
    )}
  `;
}
function renderProjectsPage() {
    const filteredProjects =
        state.selectedCategory === ''
            ? state.projects
            : state.projects.filter(project =>
                sameId(
                    project.categoryId,
                    state.selectedCategory
                )
            );
    return `
    <div class="mb-3">
      <label
        class="form-label fw-bold"
        for="categoryFilter">
        Filtrer par catégorie
      </label>
      <select
        class="form-select"
        id="categoryFilter">
        <option value="">
          Toutes les catégories
        </option>
        ${state.categories.map(category => `
          <option
            value="${esc(category.id)}"
            ${
        sameId(
            state.selectedCategory,
            category.id
        )
            ? 'selected'
            : ''
    }>
            ${esc(category.name)}
          </option>
        `).join('')}
      </select>
    </div>
    <div
      class="alert alert-info"
      role="status">
      Nombre de projets :
      <strong>
        ${filteredProjects.length}
      </strong>
    </div>
    ${
        filteredProjects.length === 0 &&
        state.selectedCategory !== ''
            ? `
          <div class="text-secondary mb-3">
            Aucun projet dans cette catégorie.
          </div>
        `
            : ''
    }
    ${listSection(
        'projects',
        filteredProjects,
        filteredProjects.length
    )}
  `;
}
function renderCategoriesPage() {
    const filteredCategories = state.selectedGroup === ''
        ? state.categories
        : state.categories.filter(category =>
            sameId(category.groupId, state.selectedGroup)
        );
    return `
    <div class="mb-3">
      <label class="form-label fw-bold" for="groupFilter">
        Filtrer par groupe
      </label>
      <select class="form-select" id="groupFilter">
        <option value="">Tous les groupes</option>
        ${state.groups.map(group => `
          <option value="${esc(group.id)}"
            ${sameId(state.selectedGroup, group.id) ? 'selected' : ''}>
            ${esc(group.name)}
          </option>
        `).join('')}
      </select>
    </div>
    <div class="alert alert-info" role="status">
      Nombre de catégories : <strong>${filteredCategories.length}</strong>
    </div>
    ${filteredCategories.length === 0 && state.selectedGroup !== ''
        ? '<div class="text-secondary mb-3">Aucune catégorie dans ce groupe.</div>'
        : ''}
    ${listSection('categories', filteredCategories, filteredCategories.length)}
  `;
}