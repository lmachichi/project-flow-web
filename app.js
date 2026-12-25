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

// ========================================
// THEME
// ========================================

function applyTheme() {
    document.body.dataset.theme = state.theme;

    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
            'content',
            state.theme === 'dark'
                ? '#171923'
                : '#f7f8fc'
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
            state.theme === 'dark'
                ? 'light'
                : 'dark';

        localStorage.setItem(
            'pfm-theme',
            state.theme
        );

        applyTheme();
        bindThemeButton();
    };
}

applyTheme();

// ========================================
// CONFIGURATION DES ENTITES
// ========================================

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

// ========================================
// FONCTIONS UTILITAIRES
// ========================================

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
        : (
            value?.content ||
            value?.items ||
            []
        );

function sameId(a, b) {
    return String(a) === String(b);
}

function nextId(kind) {
    return Math.max(
        0,
        ...state[kind].map(
            item => Number(item.id) || 0
        )
    ) + 1;
}

// ========================================
// NOTIFICATIONS
// ========================================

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

// ========================================
// COMMUNICATION AVEC L'API
// ========================================

async function request(path, options = {}) {
    const headers = {
        Accept: 'application/json',

        ...(options.body
            ? { 'Content-Type': 'application/json' }
            : {}),

        ...(state.token
            ? {
                Authorization: `Bearer ${state.token}`
            }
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
            `Impossible de joindre l'API à ${
                API_BASE || 'localhost:8080'
            }. Vérifiez le réseau et le CORS du backend.`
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
                : `Réponse de l'API : HTTP ${response.status}.`
        );
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

// ========================================
// PAGE AUTHENTIFICATION
// ========================================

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

        <form
          id="auth-form"
          class="d-grid gap-3">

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

// ========================================
// CHARGEMENT DES DONNEES
// ========================================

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
        if (!state.token) {
            return authView();
        }

        renderShell(error.message);
    }
}

// ========================================
// CARTES DES ELEMENTS
// ========================================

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

// ========================================
// LISTE DES ELEMENTS
// ========================================

function listSection(
    kind,
    items,
    limit = 4
) {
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

// ========================================
// ACCUEIL - STATISTIQUES
// ========================================

function renderHomeStatistics() {

    // TACHES PAR PROJET

    const byProject =
        state.projects.map(project => ({

            name: project.name,

            tasks: state.tasks.filter(
                task =>
                    sameId(
                        task.projectId,
                        project.id
                    )
            ).length

        }));

    // TACHES ET PROJETS PAR CATEGORIE

    const byCategory =
        state.categories.map(category => {

            const projects =
                state.projects.filter(
                    project =>
                        sameId(
                            project.categoryId,
                            category.id
                        )
                );

            return {

                name: category.name,

                tasks: state.tasks.filter(
                    task =>
                        projects.some(
                            project =>
                                sameId(
                                    project.id,
                                    task.projectId
                                )
                        )
                ).length,

                projects: projects.length

            };
        });

    // TACHES, PROJETS ET CATEGORIES PAR GROUPE

    const byGroup =
        state.groups.map(group => {

            const categories =
                state.categories.filter(
                    category =>
                        sameId(
                            category.groupId,
                            group.id
                        )
                );

            const projects =
                state.projects.filter(
                    project =>
                        categories.some(
                            category =>
                                sameId(
                                    category.id,
                                    project.categoryId
                                )
                        )
                );

            return {

                name: group.name,

                tasks: state.tasks.filter(
                    task =>
                        projects.some(
                            project =>
                                sameId(
                                    project.id,
                                    task.projectId
                                )
                        )
                ).length,

                projects: projects.length,

                categories: categories.length

            };
        });

    const section = (title, rows) => `
    <section class="mb-4">

      <h3 class="h5 mb-3">
        ${esc(title)}
      </h3>

      ${
        rows.length
            ? `
            <div class="item-list">

              ${rows.map(item => `

                <div class="item-card">

                  <div class="item-body">
                    <strong>
                      ${esc(item.name)}
                    </strong>
                  </div>

                  <div class="d-flex flex-wrap gap-2 justify-content-end">

                    <span class="badge text-bg-primary">
                      ${item.tasks}
                      ${
                item.tasks > 1
                    ? 'tâches'
                    : 'tâche'
            }
                    </span>

                    ${
                item.projects !== undefined
                    ? `
                          <span class="badge text-bg-success">

                            ${item.projects}

                            ${
                        item.projects > 1
                            ? 'projets'
                            : 'projet'
                    }

                          </span>
                        `
                    : ''
            }

                    ${
                item.categories !== undefined
                    ? `
                          <span class="badge text-bg-warning">

                            ${item.categories}

                            ${
                        item.categories > 1
                            ? 'catégories'
                            : 'catégorie'
                    }

                          </span>
                        `
                    : ''
            }

                  </div>

                </div>

              `).join('')}

            </div>
          `

            : `
            <p class="text-secondary">
              Aucune donnée.
            </p>
          `
    }

    </section>
  `;

    return `
    <h1 class="h4 mb-4">
      Statistiques
    </h1>

    ${section('Par projet', byProject)}

    ${section('Par catégorie', byCategory)}

    ${section('Par groupe', byGroup)}
  `;
}

// ========================================
// PAGE TASKS
// ========================================

function renderTasksPage() {

    const filteredTasks =
        state.selectedProject === ''
            ? state.tasks
            : state.tasks.filter(
                task =>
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

// ========================================
// PAGE PROJECTS
// ========================================

function renderProjectsPage() {

    const filteredProjects =
        state.selectedCategory === ''
            ? state.projects
            : state.projects.filter(
                project =>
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

    <div class="alert alert-info" role="status">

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

// ========================================
// PAGE CATEGORIES
// ========================================

function renderCategoriesPage() {

    const filteredCategories =
        state.selectedGroup === ''
            ? state.categories
            : state.categories.filter(
                category =>
                    sameId(
                        category.groupId,
                        state.selectedGroup
                    )
            );

    return `
    <div class="mb-3">

      <label
        class="form-label fw-bold"
        for="groupFilter">
        Filtrer par groupe
      </label>

      <select
        class="form-select"
        id="groupFilter">

        <option value="">
          Tous les groupes
        </option>

        ${state.groups.map(group => `

          <option
            value="${esc(group.id)}"

            ${
        sameId(
            state.selectedGroup,
            group.id
        )
            ? 'selected'
            : ''
    }>

            ${esc(group.name)}

          </option>

        `).join('')}

      </select>

    </div>

    <div class="alert alert-info" role="status">

      Nombre de catégories :

      <strong>
        ${filteredCategories.length}
      </strong>

    </div>

    ${
        filteredCategories.length === 0 &&
        state.selectedGroup !== ''
            ? `
          <div class="text-secondary mb-3">
            Aucune catégorie dans ce groupe.
          </div>
        `
            : ''
    }

    ${listSection(
        'categories',
        filteredCategories,
        filteredCategories.length
    )}
  `;
}
// ========================================
// INTERFACE PRINCIPALE
// ========================================

function renderShell(error = '') {

    const pageTitles = {
        home: 'Accueil',
        tasks: 'Tâches',
        projects: 'Projets',
        categories: 'Catégories'
    };

    const display =
        state.page === 'home'
            ? renderHomeStatistics()

            : state.page === 'tasks'
                ? renderTasksPage()

                : state.page === 'projects'
                    ? renderProjectsPage()

                    : state.page === 'categories'
                        ? renderCategoriesPage()

                        : listSection(
                            state.page,
                            state[state.page],
                            100
                        );

    app.innerHTML = `

    <div class="app-shell">

      <header class="topbar">

        <div class="brand">

          <span class="brand-mark">
            P
          </span>

          <span>
            Project Flow
          </span>

        </div>

        <div class="d-flex align-items-center gap-2">

          <button
            class="theme-button"
            data-theme-toggle>
          </button>

          <button
            id="install-app"
            class="install-button d-none">
            Installer
          </button>

          <span
            class="avatar"
            aria-label="Compte">

            ${esc(
        (state.email || 'P')
            .slice(0, 1)
            .toUpperCase()
    )}

          </span>

        </div>

      </header>

      ${
        error
            ? `
            <div
              class="error-box mb-3"
              role="alert">

              ${esc(error)}

              <button
                id="retry"
                class="btn btn-sm btn-link">

                Réessayer

              </button>

            </div>
          `
            : ''
    }

      <main>

        <div class="section-head">

          <h2>
            ${pageTitles[state.page]}
          </h2>

          <button
            class="btn btn-sm btn-outline-secondary"
            id="logout">

            Quitter

          </button>

        </div>

        ${display}

      </main>

    </div>

    <nav
      class="bottom-nav"
      aria-label="Navigation">

      <div class="bottom-nav-inner">

        ${[
        ['home', '⌂', 'Accueil'],
        ['tasks', '✓', 'Tâches'],
        ['projects', '◈', 'Projets'],
        ['categories', '◇', 'Catégories']

    ].map(([key, icon, label]) => `

          <button
            class="nav-button ${
        state.page === key
            ? 'active'
            : ''
    }"
            data-nav="${key}">

            <span class="nav-icon">
              ${icon}
            </span>

            ${label}

          </button>

        `).join('')}

      </div>

    </nav>

    <div
      class="modal fade"
      id="item-modal"
      tabindex="-1"
      aria-hidden="true">

      <div class="modal-dialog modal-dialog-centered">

        <div class="modal-content">

          <form id="item-form">

            <div class="modal-header">

              <h2
                class="modal-title fs-5"
                id="modal-title">

                Ajouter

              </h2>

              <button
                type="button"
                class="btn-close"
                data-bs-dismiss="modal"
                aria-label="Fermer">
              </button>

            </div>

            <div
              class="modal-body"
              id="modal-fields">
            </div>

            <div class="modal-footer">

              <button
                type="button"
                class="btn btn-light"
                data-bs-dismiss="modal">

                Annuler

              </button>

              <button
                type="submit"
                class="btn btn-primary">

                Enregistrer

              </button>

            </div>

          </form>

        </div>

      </div>

    </div>
  `;

    bindThemeButton();

    // FILTRE TASKS PAR PROJET

    document
        .querySelector('#projectFilter')
        ?.addEventListener('change', event => {

            state.selectedProject =
                event.target.value;

            renderShell();

        });

    // FILTRE PROJECTS PAR CATEGORIE

    document
        .querySelector('#categoryFilter')
        ?.addEventListener('change', event => {

            state.selectedCategory =
                event.target.value;

            renderShell();

        });

    // FILTRE CATEGORIES PAR GROUPE

    document
        .querySelector('#groupFilter')
        ?.addEventListener('change', event => {

            state.selectedGroup =
                event.target.value;

            renderShell();

        });

    // NAVIGATION

    document
        .querySelectorAll('[data-nav]')
        .forEach(button => {

            button.onclick = () => {

                state.page =
                    button.dataset.nav;

                renderShell();

            };

        });

    // DECONNEXION

    document.querySelector('#logout').onclick =
        () => {

            state.token = '';
            state.email = '';

            state.selectedProject = '';
            state.selectedCategory = '';
            state.selectedGroup = '';

            state.page = 'home';

            localStorage.removeItem('pfm-token');
            localStorage.removeItem('pfm-email');

            authView();

        };

    document
        .querySelector('#retry')
        ?.addEventListener('click', loadData);

    // AJOUTER

    document
        .querySelectorAll('[data-new]')
        .forEach(button => {

            button.onclick = () =>
                editItem(
                    button.dataset.new
                );

        });

    // MODIFIER

    document
        .querySelectorAll('[data-edit]')
        .forEach(button => {

            button.onclick = () =>
                editItem(
                    button.dataset.edit,
                    button.dataset.id
                );

        });

    // SUPPRIMER

    document
        .querySelectorAll('[data-delete]')
        .forEach(button => {

            button.onclick = () =>
                deleteItem(
                    button.dataset.delete,
                    button.dataset.id
                );

        });

    bindInstallButton();
}

// ========================================
// INSTALLATION PWA
// ========================================

function bindInstallButton() {

    const button =
        document.querySelector('#install-app');

    if (!button) return;

    button.classList.remove('d-none');

    button.onclick = async () => {

        if (state.installPrompt) {

            state.installPrompt.prompt();

            await state.installPrompt.userChoice;

            state.installPrompt = null;

            button.classList.add('d-none');

            return;

        }

        alert(

            window.isSecureContext

                ? 'Dans Chrome, ouvrez le menu ⋮ puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'

                : 'L’installation PWA exige HTTPS. L’adresse locale permet d’utiliser l’application, mais pas de l’installer.'

        );

    };
}

// ========================================
// NOUVEAU : GENERATION DES SELECTEURS
// AFFICHAGE DES NOMS AU LIEU DES ID
// ========================================

function selectField(
    field,
    label,
    items,
    selected = '',
    placeholder = 'Choisir...',
    required = false
) {

    return `

    <div class="mb-3">

      <label
        class="form-label"
        for="field-${field}">

        ${esc(label)}

        ${required ? ' *' : ''}

      </label>

      <select
        class="form-select"
        id="field-${field}"
        name="${field}"
        ${required ? 'required' : ''}>

        <option value="">
          ${esc(placeholder)}
        </option>

        ${items.map(item => `

          <option
            value="${esc(item.id)}"

            ${
        sameId(
            item.id,
            selected
        )
            ? 'selected'
            : ''
    }>

            ${esc(item.name)}

          </option>

        `).join('')}

      </select>

    </div>

  `;

}

// ========================================
// NOUVEAU : CHAMPS DES FORMULAIRES
// ========================================

function fieldFor(field, value = '') {

    // SELECTION D'UNE CATEGORIE
    // PAR SON NOM

    if (field === 'categoryId') {

        return selectField(

            'categoryId',

            'Catégorie',

            state.categories,

            value,

            'Choisir une catégorie'

        );

    }

    // SELECTION D'UN PROJET
    // PAR SON NOM

    if (field === 'projectId') {

        return selectField(

            'projectId',

            'Projet',

            state.projects,

            value,

            'Choisir un projet',

            true

        );

    }

    // SELECTION D'UN GROUPE
    // PAR SON NOM

    if (field === 'groupId') {

        return selectField(

            'groupId',

            'Groupe',

            state.groups,

            value,

            'Choisir un groupe'

        );

    }

    const label = {

        name: 'Nom',

        description: 'Description'

    }[field] || field;

    const required =
        field === 'name'
            ? 'required'
            : '';

    const type =
        field === 'description'
            ? 'textarea'
            : 'text';

    return `

    <div class="mb-3">

      <label
        class="form-label"
        for="field-${field}">

        ${esc(label)}

        ${required ? ' *' : ''}

      </label>

      ${
        type === 'textarea'

            ? `

            <textarea
              class="form-control"
              id="field-${field}"
              name="${field}"
              rows="3">

              ${esc(value)}

            </textarea>

          `

            : `

            <input
              class="form-control"
              id="field-${field}"
              name="${field}"
              type="${type}"
              value="${esc(value)}"
              ${required}>

          `

    }

    </div>

  `;

}

// ========================================
// NOUVEAU : FORMULAIRE PROJECTS
// GROUPE -> CATEGORIE
// ========================================

function projectCategoryFields(existing) {

    // RECUPERER LA CATEGORIE ACTUELLE
    // DU PROJET EN MODIFICATION

    const currentCategory =
        state.categories.find(

            category =>
                sameId(

                    category.id,

                    existing?.categoryId

                )

        );

    // RECUPERER LE GROUPE
    // DE CETTE CATEGORIE

    const currentGroupId =
        currentCategory?.groupId ?? '';

    return `

    <div class="mb-3">

      <label
        class="form-label"
        for="project-group">

        Groupe

      </label>

      <select
        class="form-select"
        id="project-group">

        <option value="">
          Tous les groupes
        </option>

        ${state.groups.map(group => `

          <option

            value="${esc(group.id)}"

            ${
        sameId(
            group.id,
            currentGroupId
        )
            ? 'selected'
            : ''
    }>

            ${esc(group.name)}

          </option>

        `).join('')}

      </select>

    </div>

    <div class="mb-3">

      <label
        class="form-label"
        for="field-categoryId">

        Catégorie

      </label>

      <select
        class="form-select"
        id="field-categoryId"
        name="categoryId">

        <option value="">
          Choisir une catégorie
        </option>

      </select>

    </div>

  `;

}

// ========================================
// NOUVEAU : FORMULAIRE CATEGORIES
// AFFICHER LE NOM DU GROUPE
// ========================================

function categoryGroupFields(existing) {

    return `

    <div class="mb-3">

      <label
        class="form-label"
        for="field-groupId">

        Groupe

      </label>

      <select
        class="form-select"
        id="field-groupId"
        name="groupId">

        <option value="">
          Choisir un groupe
        </option>

        ${state.groups.map(group => `

          <option

            value="${esc(group.id)}"

            ${
        sameId(
            group.id,
            existing?.groupId
        )
            ? 'selected'
            : ''
    }>

            ${esc(group.name)}

          </option>

        `).join('')}

      </select>

    </div>

  `;

}

// ========================================
// FORMULAIRE TASKS
// GROUPE -> CATEGORIE -> PROJET
// ========================================

function taskProjectFields(existing) {

    const currentProject =
        state.projects.find(

            project =>
                sameId(

                    project.id,

                    existing?.projectId

                )

        );

    const currentCategory =
        state.categories.find(

            category =>
                sameId(

                    category.id,

                    currentProject?.categoryId

                )

        );

    const currentGroupId =
        currentCategory?.groupId ?? '';

    return `

    <div class="mb-3">

      <label
        class="form-label"
        for="task-group">

        Groupe

      </label>

      <select
        class="form-select"
        id="task-group">

        <option value="">
          Tous les groupes
        </option>

        ${state.groups.map(group => `

          <option

            value="${esc(group.id)}"

            ${
        sameId(
            group.id,
            currentGroupId
        )
            ? 'selected'
            : ''
    }>

            ${esc(group.name)}

          </option>

        `).join('')}

      </select>

    </div>

    <div class="mb-3">

      <label
        class="form-label"
        for="task-category">

        Catégorie

      </label>

      <select
        class="form-select"
        id="task-category">

        <option value="">
          Toutes les catégories
        </option>

      </select>

    </div>

    <div class="mb-3">

      <label
        class="form-label"
        for="field-projectId">

        Projet *

      </label>

      <select
        class="form-select"
        id="field-projectId"
        name="projectId"
        required>

        <option value="">
          Choisir un projet
        </option>

      </select>

    </div>

  `;

}

// ========================================
// NOUVEAU : LOGIQUE DEPENDANTE PROJECTS
// ========================================

function bindProjectCategoryFields(existing) {

    const groupSelect =
        document.querySelector('#project-group');

    const categorySelect =
        document.querySelector('#field-categoryId');

    if (!groupSelect || !categorySelect) {
        return;
    }

    function refreshCategories(selected = '') {

        // SI UN GROUPE EST CHOISI,
        // AFFICHER UNIQUEMENT SES CATEGORIES

        const categories =
            state.categories.filter(

                category =>

                    !groupSelect.value ||

                    sameId(

                        category.groupId,

                        groupSelect.value

                    )

            );

        categorySelect.innerHTML = `

      <option value="">
        Choisir une catégorie
      </option>

      ${categories.map(category => `

        <option
          value="${esc(category.id)}">

          ${esc(category.name)}

        </option>

      `).join('')}

    `;

        // CONSERVER LA CATEGORIE ACTUELLE
        // EN MODE MODIFICATION

        if (

            selected !== '' &&

            selected !== null &&

            selected !== undefined &&

            categories.some(

                category =>

                    sameId(
                        category.id,
                        selected
                    )

            )

        ) {

            categorySelect.value =
                String(selected);

        }

    }

    // INITIALISATION

    refreshCategories(
        existing?.categoryId ?? ''
    );

    // CHANGEMENT DU GROUPE

    groupSelect.addEventListener(

        'change',

        () => {

            refreshCategories();

        }

    );

}

// ========================================
// LOGIQUE DEPENDANTE TASKS
// GROUPE -> CATEGORIE -> PROJET
// ========================================

function bindTaskProjectFields(existing) {

    const currentProject =
        state.projects.find(

            project =>

                sameId(

                    project.id,

                    existing?.projectId

                )

        );

    const currentCategory =
        state.categories.find(

            category =>

                sameId(

                    category.id,

                    currentProject?.categoryId

                )

        );

    const groupSelect =
        document.querySelector('#task-group');

    const categorySelect =
        document.querySelector('#task-category');

    const projectSelect =
        document.querySelector('#field-projectId');

    if (

        !groupSelect ||

        !categorySelect ||

        !projectSelect

    ) {

        return;

    }

    // ====================================
    // ACTUALISER LES CATEGORIES
    // ====================================

    function refreshCategories(selected = '') {

        const categories =
            state.categories.filter(

                category =>

                    !groupSelect.value ||

                    sameId(

                        category.groupId,

                        groupSelect.value

                    )

            );

        categorySelect.innerHTML = `

      <option value="">
        Toutes les catégories
      </option>

      ${categories.map(category => `

        <option
          value="${esc(category.id)}">

          ${esc(category.name)}

        </option>

      `).join('')}

    `;

        if (

            selected !== '' &&

            selected !== null &&

            selected !== undefined &&

            categories.some(

                category =>

                    sameId(

                        category.id,

                        selected

                    )

            )

        ) {

            categorySelect.value =
                String(selected);

        }

    }

    // ====================================
    // ACTUALISER LES PROJETS
    // ====================================

    function refreshProjects(selected = '') {

        const projects =
            state.projects.filter(project => {

                const category =
                    state.categories.find(

                        item =>

                            sameId(

                                item.id,

                                project.categoryId

                            )

                    );

                return (

                    (

                        !categorySelect.value ||

                        sameId(

                            project.categoryId,

                            categorySelect.value

                        )

                    )

                    &&

                    (

                        !groupSelect.value ||

                        sameId(

                            category?.groupId,

                            groupSelect.value

                        )

                    )

                );

            });

        projectSelect.innerHTML = `

      <option value="">
        Choisir un projet
      </option>

      ${projects.map(project => `

        <option
          value="${esc(project.id)}">

          ${esc(project.name)}

          ${
            project.description

                ? ` — ${esc(
                    project.description.slice(
                        0,
                        55
                    )
                )}`

                : ''

        }

        </option>

      `).join('')}

    `;

        if (

            selected !== '' &&

            selected !== null &&

            selected !== undefined &&

            projects.some(

                project =>

                    sameId(

                        project.id,

                        selected

                    )

            )

        ) {

            projectSelect.value =
                String(selected);

        }

    }

    // ====================================
    // INITIALISATION
    // ====================================

    refreshCategories(

        currentCategory?.id ?? ''

    );

    refreshProjects(

        existing?.projectId ?? ''

    );

    // ====================================
    // CHANGEMENT DU GROUPE
    // ====================================

    groupSelect.addEventListener(

        'change',

        () => {

            refreshCategories();

            refreshProjects();

        }

    );

    // ====================================
    // CHANGEMENT DE LA CATEGORIE
    // ====================================

    categorySelect.addEventListener(

        'change',

        () => {

            refreshProjects();

        }

    );

}

// ========================================
// NOUVEAU : AJOUTER / MODIFIER
// TASKS / PROJECTS / CATEGORIES
// ========================================

async function editItem(kind, id = '') {

    const info = meta[kind];

    const existing = id !== ''

        ? state[kind].find(

            item =>

                sameId(

                    item.id,

                    id

                )

        )

        : null;

    // TITRE DU FORMULAIRE

    document.querySelector('#modal-title')
        .textContent =

        `${
            existing
                ? 'Modifier'
                : 'Ajouter'
        } ${info.label.toLowerCase()}`;

    // ====================================
    // CHAMPS NORMAUX
    // ====================================

    const normalFields =

        info.fields

            .filter(field => {

                // NE PAS AFFICHER L'ID

                if (field === 'id') {

                    return false;

                }

                // POUR TASKS,
                // LE PROJET EST GERE SEPAREMENT

                if (

                    kind === 'tasks' &&

                    field === 'projectId'

                ) {

                    return false;

                }

                // POUR PROJECTS,
                // LA CATEGORIE EST GEREE
                // PAR LE GROUPE

                if (

                    kind === 'projects' &&

                    field === 'categoryId'

                ) {

                    return false;

                }

                // POUR CATEGORIES,
                // LE GROUPE EST GERE SEPAREMENT

                if (

                    kind === 'categories' &&

                    field === 'groupId'

                ) {

                    return false;

                }

                return true;

            })

            .map(field =>

                fieldFor(

                    field,

                    existing?.[field] ?? ''

                )

            )

            .join('');

    // ====================================
    // CHAMPS SPECIFIQUES
    // ====================================

    let relationFields = '';

    // TASKS

    if (kind === 'tasks') {

        relationFields =

            taskProjectFields(existing);

    }

    // PROJECTS

    if (kind === 'projects') {

        relationFields =

            projectCategoryFields(existing);

    }

    // CATEGORIES

    if (kind === 'categories') {

        relationFields =

            categoryGroupFields(existing);

    }

    // AFFICHER LE FORMULAIRE

    document.querySelector('#modal-fields')
        .innerHTML =

        normalFields +

        relationFields;

    // ====================================
    // ACTIVER LES LISTES DEPENDANTES
    // ====================================

    if (kind === 'tasks') {

        bindTaskProjectFields(existing);

    }

    if (kind === 'projects') {

        bindProjectCategoryFields(existing);

    }

    // ====================================
    // OUVRIR LA FENETRE MODALE
    // ====================================

    const modal =

        bootstrap.Modal.getOrCreateInstance(

            document.querySelector('#item-modal')

        );

    modal.show();

    // ====================================
    // ENREGISTRER LES DONNEES
    // ====================================

    document.querySelector('#item-form')
        .onsubmit = async event => {

        event.preventDefault();

        const form =

            new FormData(

                event.currentTarget

            );

        const body = {

            id: existing?.id ?? nextId(kind)

        };

        for (

            const field of info.fields.filter(

            field => field !== 'id'

        )

            ) {

            const raw =

                String(

                    form.get(field) ?? ''

                ).trim();

            // LES ID RESTENT NUMERIQUES
            // POUR LE BACKEND

            body[field] =

                field.endsWith('Id')

                    ? (

                        raw

                            ? Number(raw)

                            : null

                    )

                    : (

                        raw || null

                    );

        }

        try {

            await request(

                `${info.path}${

                    existing

                        ? `/${existing.id}`

                        : ''

                }`,

                {

                    method:

                        existing

                            ? 'PUT'

                            : 'POST',

                    body: JSON.stringify(body)

                }

            );

            const modalElement =

                document.querySelector('#item-modal');

            await new Promise(resolve => {

                modalElement.addEventListener(

                    'hidden.bs.modal',

                    resolve,

                    { once: true }

                );

                modal.hide();

            });

            toast(

                `${info.label} enregistré.`

            );

            await loadData();

        } catch (error) {

            toast(

                error.message,

                true

            );

        }

    };

}

// ========================================
// SUPPRIMER UN ELEMENT
// ========================================

async function deleteItem(kind, id) {

    const item =

        state[kind].find(

            row =>

                sameId(

                    row.id,

                    id

                )

        );

    if (

        !confirm(

            `Supprimer « ${
                item?.name ||
                meta[kind].label
            } » ?`

        )

    ) {

        return;

    }

    try {

        await request(

            `${meta[kind].path}/${encodeURIComponent(id)}`,

            {

                method: 'DELETE'

            }

        );

        toast('Élément supprimé.');

        await loadData();

    } catch (error) {

        toast(

            error.message,

            true

        );

    }

}

// ========================================
// SERVICE WORKER
// ========================================

if ('serviceWorker' in navigator) {

    window.addEventListener(

        'load',

        () =>

            navigator.serviceWorker

                .register('/service-worker.js')

                .catch(() => {})

    );

}

// ========================================
// INSTALLATION PWA
// ========================================

window.addEventListener(

    'beforeinstallprompt',

    event => {

        event.preventDefault();

        state.installPrompt = event;

        document

            .querySelector('#install-app')

            ?.classList.remove('d-none');

    }

);

// ========================================
// DEMARRAGE DE L'APPLICATION
// ========================================

if (state.token) {

    loadData();

} else {

    authView();

}