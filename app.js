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

    // NOUVEAU : filtre des catégories par groupe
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
    const button =
        document.querySelector('[data-theme-toggle]');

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
// CONFIGURATION DES DONNEES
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

    if (response.status === 204) {
        return null;
    }

    return response.json();
}


// ========================================
// PAGE CONNEXION / INSCRIPTION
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
        if (!state.token) return authView();

        renderShell(error.message);
    }
}


// ========================================
// AFFICHAGE D'UNE CARTE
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


// ========================================
// PAGE ACCUEIL
// STATISTIQUES UNIQUEMENT
// ========================================

function renderHomeStatistics() {

    const count = (items, id, key) =>
        items.filter(
            item => sameId(item[key], id)
        ).length;

    const section = (title, rows) => `
    <section class="mb-4">

      <h3 class="h5">${title}</h3>

      ${
        rows.length

            ? `
            <div class="item-list">

              ${rows.map(([name, n]) => `
                <div class="item-card">

                  <div class="item-body">
                    <strong>${esc(name)}</strong>
                  </div>

                  <span class="badge text-bg-primary">
                    ${n} tâche(s)
                  </span>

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

    // Nombre de tâches par projet

    const byProject =
        state.projects.map(project => [

            project.name,

            count(
                state.tasks,
                project.id,
                'projectId'
            )

        ]);

    // Nombre de tâches par catégorie

    const byCategory =
        state.categories.map(category => [

            category.name,

            state.tasks.filter(task => {

                const project =
                    state.projects.find(
                        project =>
                            sameId(
                                project.id,
                                task.projectId
                            )
                    );

                return (
                    project &&
                    sameId(
                        project.categoryId,
                        category.id
                    )
                );

            }).length

        ]);

    // Nombre de tâches par groupe

    const byGroup =
        state.groups.map(group => [

            group.name,

            state.tasks.filter(task => {

                const project =
                    state.projects.find(
                        project =>
                            sameId(
                                project.id,
                                task.projectId
                            )
                    );

                const category =
                    state.categories.find(
                        category =>
                            sameId(
                                category.id,
                                project?.categoryId
                            )
                    );

                return (
                    category &&
                    sameId(
                        category.groupId,
                        group.id
                    )
                );

            }).length

        ]);

    return `
    <h1 class="h4 mb-4">
      Statistiques des tâches
    </h1>

    ${section('Par groupe', byGroup)}

    ${section('Par catégorie', byCategory)}

    ${section('Par projet', byProject)}
  `;
}


// ========================================
// PAGE TASKS
// FILTRE DES TACHES PAR PROJET
// ========================================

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

    <div
      class="alert alert-info"
      role="status">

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
// FILTRE DES PROJETS PAR CATEGORIE
// ========================================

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


// ========================================
// NOUVEAU
// PAGE CATEGORIES
// FILTRE DES CATEGORIES PAR GROUPE
// ========================================

function renderCategoriesPage() {

    // Si aucun groupe n'est sélectionné,
    // afficher toutes les catégories.
    //
    // Sinon, afficher seulement les catégories
    // qui appartiennent au groupe choisi.

    const filteredCategories =
        state.selectedGroup === ''

            ? state.categories

            : state.categories.filter(category =>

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

    <div
      class="alert alert-info"
      role="status">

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
// AFFICHAGE PRINCIPAL DE L'APPLICATION
// ========================================

function renderShell(error = '') {

    const pageTitles = {
        home: 'Accueil',
        tasks: 'Tâches',
        projects: 'Projets',
        categories: 'Catégories'
    };

    // Choisir la page à afficher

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
            class="nav-button
              ${state.page === key ? 'active' : ''}"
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


    // ====================================
    // FILTRE DES TASKS PAR PROJECT
    // ====================================

    document
        .querySelector('#projectFilter')
        ?.addEventListener('change', event => {

            state.selectedProject =
                event.target.value;

            renderShell();
        });


    // ====================================
    // FILTRE DES PROJECTS PAR CATEGORY
    // ====================================

    document
        .querySelector('#categoryFilter')
        ?.addEventListener('change', event => {

            state.selectedCategory =
                event.target.value;

            renderShell();
        });


    // ====================================
    // NOUVEAU
    // FILTRE DES CATEGORIES PAR GROUP
    // ====================================

    document
        .querySelector('#groupFilter')
        ?.addEventListener('change', event => {

            state.selectedGroup =
                event.target.value;

            renderShell();
        });


    // ====================================
    // NAVIGATION
    // ====================================

    document
        .querySelectorAll('[data-nav]')
        .forEach(button => {

            button.onclick = () => {

                state.page =
                    button.dataset.nav;

                renderShell();
            };
        });


    // ====================================
    // DECONNEXION
    // ====================================

    document.querySelector('#logout').onclick =
        () => {

            state.token = '';

            state.email = '';

            state.selectedProject = '';

            state.selectedCategory = '';

            // Réinitialiser le nouveau filtre

            state.selectedGroup = '';

            state.page = 'home';

            localStorage.removeItem('pfm-token');

            localStorage.removeItem('pfm-email');

            authView();
        };


    // Réessayer le chargement

    document
        .querySelector('#retry')
        ?.addEventListener('click', loadData);


    // Ajouter un élément

    document
        .querySelectorAll('[data-new]')
        .forEach(button => {

            button.onclick = () =>

                editItem(button.dataset.new);
        });


    // Modifier un élément

    document
        .querySelectorAll('[data-edit]')
        .forEach(button => {

            button.onclick = () =>

                editItem(
                    button.dataset.edit,
                    button.dataset.id
                );
        });


    // Supprimer un élément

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

                : 'L’installation PWA exige HTTPS. L’adresse locale en http://192.168… permet d’utiliser l’application, mais pas de l’installer.'
        );
    };
}


// ========================================
// CHAMPS DES FORMULAIRES
// ========================================

function fieldFor(field, value = '') {

    const label = {
        name: 'Nom',
        description: 'Description',
        categoryId: 'ID de catégorie',
        projectId: 'ID de projet',
        groupId: 'ID de groupe'
    }[field];

    const required =
        field === 'name'
            ? 'required'
            : '';

    const type =
        field === 'description'

            ? 'textarea'

            : field.endsWith('Id')

                ? 'number'

                : 'text';

    return `
    <div class="mb-3">

      <label
        class="form-label"
        for="field-${field}">

        ${label}

        ${required ? ' *' : ''}

      </label>

      ${
        type === 'textarea'

            ? `
            <textarea
              class="form-control"
              id="field-${field}"
              name="${field}"
              rows="3">${esc(value)}</textarea>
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
// GENERATION DES IDENTIFIANTS
// ========================================

function nextId(kind) {

    return Math.max(

        0,

        ...state[kind].map(

            item => Number(item.id) || 0

        )

    ) + 1;
}


// ========================================
// FORMULAIRE D'UNE TACHE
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
        sameId(group.id, currentGroupId)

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

      </select>

    </div>
  `;
}


// ========================================
// AJOUTER / MODIFIER UN ELEMENT
// ========================================

async function editItem(kind, id = '') {

    const info = meta[kind];

    const existing = id

        ? state[kind].find(

            item => sameId(item.id, id)

        )

        : null;


    document.querySelector('#modal-title').textContent =

        `${existing ? 'Modifier' : 'Ajouter'} ${info.label.toLowerCase()}`;


    document.querySelector('#modal-fields').innerHTML =

        info.fields

            .filter(field =>

                field !== 'id' &&

                !(kind === 'tasks' && field === 'projectId')

            )

            .map(field =>

                fieldFor(

                    field,

                    existing?.[field] ?? ''

                )

            )

            .join('')

        +

        (

            kind === 'tasks'

                ? taskProjectFields(existing)

                : ''

        );


    // ====================================
    // SELECTEURS DEPENDANTS POUR TASKS
    // ====================================

    if (kind === 'tasks') {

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


        const chosenCategory = currentCategoryId =>

            currentCategoryId ||

            (

                existing

                    ? String(currentCategory?.id ?? '')

                    : ''

            );


        // Actualiser les catégories

        const refreshCategories = (selected = '') => {

            const categories =
                state.categories.filter(category =>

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

          <option value="${esc(category.id)}">

            ${esc(category.name)}

          </option>

        `).join('')}
      `;

            if (

                selected &&

                categories.some(category =>

                    sameId(category.id, selected)

                )

            ) {

                categorySelect.value = String(selected);
            }
        };


        // Actualiser les projets

        const refreshProjects = (selected = '') => {

            const projects =
                state.projects.filter(project => {

                    const category =
                        state.categories.find(item =>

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
          Choisir un projet…
        </option>

        ${projects.map(project => `

          <option value="${esc(project.id)}">

            ${esc(project.name)}

            ${
                project.description

                    ? ` — ${esc(project.description.slice(0, 55))}`

                    : ''
            }

          </option>

        `).join('')}
      `;

            if (

                selected &&

                projects.some(project =>

                    sameId(project.id, selected)

                )

            ) {

                projectSelect.value = String(selected);
            }
        };


        refreshCategories(chosenCategory());

        refreshProjects(existing?.projectId);


        groupSelect.addEventListener(

            'change',

            () => {

                refreshCategories();

                refreshProjects();
            }
        );


        categorySelect.addEventListener(

            'change',

            () => refreshProjects()
        );
    }


    // ====================================
    // AFFICHER LA FENETRE MODALE
    // ====================================

    const modal =
        bootstrap.Modal.getOrCreateInstance(

            document.querySelector('#item-modal')
        );

    modal.show();


    // ====================================
    // ENREGISTRER
    // ====================================

    document.querySelector('#item-form').onsubmit =

        async event => {

            event.preventDefault();

            const form =
                new FormData(event.currentTarget);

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


                toast(`${info.label} enregistré.`);


                await loadData();


            } catch (error) {

                toast(error.message, true);
            }
        };
}


// ========================================
// SUPPRIMER UN ELEMENT
// ========================================

async function deleteItem(kind, id) {

    const item =
        state[kind].find(row =>

            sameId(row.id, id)
        );

    if (

        !confirm(

            `Supprimer « ${item?.name || meta[kind].label} » ?`

        )

    ) return;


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

        toast(error.message, true);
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
// INSTALLATION DE L'APPLICATION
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