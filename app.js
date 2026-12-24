const app = document.querySelector('#app');

const API_BASE = import.meta.env.DEV
    ? ''
    : 'https://project-flow-api-qwgx.onrender.com';

const state = {
    token: localStorage.getItem('pfm-token') || '',
    email: localStorage.getItem('pfm-email') || '',
    page: 'home',
    projects: [],
    tasks: [],
    groups: [],
    categories: [],
    authMode: 'login',
    installPrompt: null,
    theme: localStorage.getItem('pfm-theme') || 'light'
};

// =====================================
// THEME
// =====================================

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
    const button = document.querySelector(
        '[data-theme-toggle]'
    );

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

// =====================================
// CONFIGURATION
// =====================================

const meta = {
    projects: {
        label: 'Projet',
        plural: 'Projects',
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
        label: 'Task',
        plural: 'Tasks',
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
        label: 'Group',
        plural: 'Groups',
        icon: '◎',
        path: '/groups',
        fields: [
            'id',
            'name',
            'description'
        ]
    },

    categories: {
        label: 'Category',
        plural: 'Categories',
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

// =====================================
// NOTIFICATIONS
// =====================================

function toast(message, bad = false) {
    const el = document.createElement('div');

    el.className =
        `toast align-items-center border-0 ${
            bad ? 'text-bg-danger' : 'text-bg-dark'
        }`;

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

// =====================================
// API
// =====================================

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

// =====================================
// CONNEXION / INSCRIPTION
// =====================================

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
                document
                    .querySelector('#auth-email')
                    .value.trim();

            const password =
                document
                    .querySelector('#auth-password')
                    .value;

            try {
                const data = await request(
                    `/auth/${
                        registering ? 'register' : 'login'
                    }`,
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

// =====================================
// CHARGEMENT DES DONNEES
// =====================================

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

// =====================================
// CARTES DES ELEMENTS
// =====================================

function card(kind, item) {
    const info = meta[kind];

    const relation =
        kind === 'tasks'

            ? state.projects.find(
                x => String(x.id) === String(item.projectId)
            )?.name

            : kind === 'projects'

                ? state.categories.find(
                    x => String(x.id) === String(item.categoryId)
                )?.name

                : kind === 'categories'

                    ? state.groups.find(
                        x => String(x.id) === String(item.groupId)
                    )?.name

                    : '';

    return `

    <article class="item-card">

      <div class="item-glyph">
        ${info.icon}
      </div>

      <div class="item-body">

        <h3>
          ${esc(item.name || `${info.label} ${item.id}`)}
        </h3>

        <p>
          ${esc(item.description || 'Aucune description')}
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

// =====================================
// LISTES DES PAGES
// =====================================

function listSection(kind, items, limit = 100) {
    const info = meta[kind];

    const filtered = items.slice(0, limit);

    return `

    <div class="section-head">

      <h2>
        ${info.plural}
      </h2>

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

            ${
                filtered
                    .map(item => card(kind, item))
                    .join('')
            }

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

// =====================================
// STATISTIQUES DE L'ACCUEIL
// =====================================

function renderHomeStatistics() {

    // Associer chaque Project à son ID

    const projectsMap = new Map(
        state.projects.map(project => [
            String(project.id),
            project
        ])
    );

    // Associer chaque Category à son ID

    const categoriesMap = new Map(
        state.categories.map(category => [
            String(category.id),
            category
        ])
    );

    // Compteurs des Tasks

    const projectCounts = new Map();

    const categoryCounts = new Map();

    const groupCounts = new Map();

    // Fonction pour augmenter un compteur

    function increment(map, id) {
        if (id == null) return;

        const key = String(id);

        map.set(
            key,
            (map.get(key) || 0) + 1
        );
    }

    // =====================================
    // CALCUL DU NOMBRE DES TASKS
    // =====================================

    for (const task of state.tasks) {

        // Trouver le Project de la Task

        const project = projectsMap.get(
            String(task.projectId)
        );

        if (!project) continue;

        // Compter la Task dans son Project

        increment(
            projectCounts,
            project.id
        );

        // Trouver la Category du Project

        const category = categoriesMap.get(
            String(project.categoryId)
        );

        if (!category) continue;

        // Compter la Task dans sa Category

        increment(
            categoryCounts,
            category.id
        );

        // Compter la Task dans son Group

        increment(
            groupCounts,
            category.groupId
        );
    }

    // =====================================
    // CREATION DES SECTIONS STATISTIQUES
    // =====================================

    function statisticsSection(
        title,
        icon,
        items,
        counts,
        color
    ) {

        const rows = items.map(item => ({
            name: item.name || `#${item.id}`,

            count:
                counts.get(String(item.id)) || 0
        }));

        const max = Math.max(
            1,

            ...rows.map(row => row.count)
        );

        return `

      <section class="mb-4">

        <div class="section-head">

          <h2>
            ${icon} ${esc(title)}
          </h2>

        </div>

        <div class="item-list">

          ${
            rows.length

                ? rows.map(row => `

                <article class="item-card">

                  <div style="width:100%">

                    <div style="
                      display:flex;
                      justify-content:space-between;
                      align-items:center;
                      gap:12px;
                    ">

                      <strong>
                        ${esc(row.name)}
                      </strong>

                      <span style="
                        color:${color};
                        font-weight:700;
                        white-space:nowrap;
                      ">

                        ${row.count}
                        ${
                    row.count === 1
                        ? 'Task'
                        : 'Tasks'
                }

                      </span>

                    </div>

                    <div style="
                      height:8px;
                      background:rgba(128,128,128,.15);
                      border-radius:20px;
                      overflow:hidden;
                      margin-top:10px;
                    ">

                      <div style="
                        height:100%;
                        width:${row.count / max * 100}%;
                        background:${color};
                        border-radius:20px;
                        transition:width .3s ease;
                      "></div>

                    </div>

                  </div>

                </article>

              `).join('')

                : `

                <div class="empty-state">

                  Aucune donnée disponible

                </div>

              `
        }

        </div>

      </section>

    `;
    }

    // =====================================
    // AFFICHAGE DE L'ACCUEIL
    // =====================================

    return `

    <div class="welcome">

      <div class="eyebrow">
        Votre espace
      </div>

      <h1>

        Bonjour${
        state.email
            ? `, ${esc(state.email.split('@')[0])}`
            : ''
    }

        <span class="text-primary">
          ✦
        </span>

      </h1>

      <p>
        Voici les statistiques de vos tâches.
      </p>

    </div>

    ${
        statisticsSection(
            'Tasks par Group',
            '◎',
            state.groups,
            groupCounts,
            '#8172e5'
        )
    }

    ${
        statisticsSection(
            'Tasks par Category',
            '◇',
            state.categories,
            categoryCounts,
            '#54b6a4'
        )
    }

    ${
        statisticsSection(
            'Tasks par Project',
            '◈',
            state.projects,
            projectCounts,
            '#679be3'
        )
    }

  `;
}

// =====================================
// AFFICHAGE PRINCIPAL
// =====================================

function renderShell(error = '') {

    const pageTitles = {
        home: 'Accueil',
        tasks: 'Tasks',
        projects: 'Projects',
        categories: 'Categories',
        groups: 'Group'
    };

    // ACCUEIL = STATISTIQUES UNIQUEMENT

    const display =
        state.page === 'home'

            ? renderHomeStatistics()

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

            ${
        esc(
            (state.email || 'P')
                .slice(0, 1)
                .toUpperCase()
        )
    }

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

    <!-- MENU DE NAVIGATION -->

    <nav
      class="bottom-nav"
      aria-label="Navigation">

      <div class="bottom-nav-inner">

        ${
        [
            ['home', '⌂', 'Accueil'],
            ['tasks', '✓', 'Tasks'],
            ['projects', '◈', 'Projects'],
            ['categories', '◇', 'Categories']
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

          `).join('')
    }

      </div>

    </nav>

    <!-- FENETRE AJOUT / MODIFICATION -->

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

    // Navigation

    document
        .querySelectorAll('[data-nav]')
        .forEach(button => {

            button.onclick = () => {

                state.page = button.dataset.nav;

                renderShell();

            };

        });

    // Deconnexion

    document.querySelector('#logout').onclick = () => {

        state.token = '';
        state.email = '';

        localStorage.removeItem('pfm-token');
        localStorage.removeItem('pfm-email');

        authView();

    };

    // Reessayer le chargement

    document
        .querySelector('#retry')
        ?.addEventListener('click', loadData);

    // Ajouter

    document
        .querySelectorAll('[data-new]')
        .forEach(button => {

            button.onclick = () =>

                editItem(button.dataset.new);

        });

    // Modifier

    document
        .querySelectorAll('[data-edit]')
        .forEach(button => {

            button.onclick = () =>

                editItem(
                    button.dataset.edit,
                    button.dataset.id
                );

        });

    // Supprimer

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

// =====================================
// INSTALLATION APPLICATION PWA
// =====================================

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

// =====================================
// CHAMPS DES FORMULAIRES
// =====================================

function fieldFor(field, value = '') {

    const label = {

        name: 'Nom',

        description: 'Description',

        categoryId: 'ID de catégorie',

        projectId: 'ID de projet',

        groupId: 'ID de groupe'

    }[field];

    const required =
        field === 'name' ? 'required' : '';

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

// =====================================
// GENERATION DES ID
// =====================================

function nextId(kind) {

    return Math.max(

        0,

        ...state[kind].map(
            item => Number(item.id) || 0
        )

    ) + 1;

}

// =====================================
// RELATION GROUP / CATEGORY / PROJECT
// =====================================

function taskProjectFields(existing) {

    const currentProject =
        state.projects.find(

            project =>
                String(project.id) ===
                String(existing?.projectId)

        );

    const currentCategory =
        state.categories.find(

            category =>
                String(category.id) ===
                String(currentProject?.categoryId)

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

        ${
        state.groups.map(group => `

            <option
              value="${esc(group.id)}"

              ${
            String(group.id) ===
            String(currentGroupId)

                ? 'selected'

                : ''
        }>

              ${esc(group.name)}

            </option>

          `).join('')
    }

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

// =====================================
// AJOUT ET MODIFICATION
// =====================================

async function editItem(kind, id = '') {

    const info = meta[kind];

    const existing = id

        ? state[kind].find(

            item =>
                String(item.id) === String(id)

        )

        : null;

    document.querySelector(
        '#modal-title'
    ).textContent =

        `${
            existing ? 'Modifier' : 'Ajouter'
        } ${info.label.toLowerCase()}`;

    document.querySelector(
        '#modal-fields'
    ).innerHTML =

        info.fields

            .filter(

                field =>

                    field !== 'id' &&

                    !(
                        kind === 'tasks' &&
                        field === 'projectId'
                    )

            )

            .map(

                field =>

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

    // Filtrage des Tasks par Group,
    // Category et Project

    if (kind === 'tasks') {

        const currentProject =
            state.projects.find(

                project =>
                    String(project.id) ===
                    String(existing?.projectId)

            );

        const currentCategory =
            state.categories.find(

                category =>
                    String(category.id) ===
                    String(currentProject?.categoryId)

            );

        const groupSelect =
            document.querySelector('#task-group');

        const categorySelect =
            document.querySelector('#task-category');

        const projectSelect =
            document.querySelector('#field-projectId');

        const chosenCategory =
            currentCategoryId =>

                currentCategoryId ||

                (
                    existing

                        ? String(currentCategory?.id ?? '')

                        : ''
                );

        // Actualiser les Categories

        const refreshCategories =
            (selected = '') => {

                const categories =
                    state.categories.filter(

                        category =>

                            !groupSelect.value ||

                            String(category.groupId) ===
                            groupSelect.value

                    );

                categorySelect.innerHTML = `

          <option value="">
            Toutes les catégories
          </option>

          ${
                    categories.map(category => `

              <option value="${esc(category.id)}">

                ${esc(category.name)}

              </option>

            `).join('')
                }

        `;

                if (

                    selected &&

                    categories.some(

                        category =>
                            String(category.id) ===
                            String(selected)

                    )

                ) {

                    categorySelect.value =
                        String(selected);

                }

            };

        // Actualiser les Projects

        const refreshProjects =
            (selected = '') => {

                const projects =
                    state.projects.filter(project => {

                        const category =
                            state.categories.find(

                                item =>
                                    String(item.id) ===
                                    String(project.categoryId)

                            );

                        return (

                            (
                                !categorySelect.value ||

                                String(project.categoryId) ===
                                categorySelect.value
                            )

                            &&

                            (
                                !groupSelect.value ||

                                String(category?.groupId) ===
                                groupSelect.value
                            )

                        );

                    });

                projectSelect.innerHTML = `

          <option value="">
            Choisir un projet…
          </option>

          ${
                    projects.map(project => `

              <option value="${esc(project.id)}">

                ${esc(project.name)}

                ${
                        project.description

                            ? ` — ${
                                esc(
                                    project.description.slice(0, 55)
                                )
                            }`

                            : ''
                    }

              </option>

            `).join('')
                }

        `;

                if (

                    selected &&

                    projects.some(

                        project =>
                            String(project.id) ===
                            String(selected)

                    )

                ) {

                    projectSelect.value =
                        String(selected);

                }

            };

        refreshCategories(
            chosenCategory()
        );

        refreshProjects(
            existing?.projectId
        );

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

    const modal =
        bootstrap.Modal.getOrCreateInstance(

            document.querySelector('#item-modal')

        );

    modal.show();

    // Enregistrement

    document.querySelector(
        '#item-form'
    ).onsubmit = async event => {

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

            const raw = String(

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
                    existing ? `/${existing.id}` : ''
                }`,

                {

                    method:
                        existing ? 'PUT' : 'POST',

                    body: JSON.stringify(body)

                }

            );

            modal.hide();

            toast(`${info.label} enregistré.`);

            await loadData();

        } catch (error) {

            toast(error.message, true);

        }

    };

}

// =====================================
// SUPPRESSION
// =====================================

async function deleteItem(kind, id) {

    const item =
        state[kind].find(

            row => String(row.id) === String(id)

        );

    if (

        !confirm(

            `Supprimer « ${
                item?.name || meta[kind].label
            } » ?`

        )

    ) {

        return;

    }

    try {

        await request(

            `${meta[kind].path}/${
                encodeURIComponent(id)
            }`,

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

// =====================================
// SERVICE WORKER
// =====================================

if ('serviceWorker' in navigator) {

    window.addEventListener(

        'load',

        () =>

            navigator.serviceWorker

                .register('/service-worker.js')

                .catch(() => {})

    );

}

// =====================================
// INSTALLATION PWA
// =====================================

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

// =====================================
// DEMARRAGE DE L'APPLICATION
// =====================================

if (state.token) {

    loadData();

} else {

    authView();

}