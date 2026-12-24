const app = document.querySelector('#app');

const API_BASE = import.meta.env.DEV
    ? ''
    : 'https://project-flow-api-qwgx.onrender.com';

// ==========================================
// ETAT DE L'APPLICATION
// ==========================================

const state = {
    token: localStorage.getItem('pfm-token') || '',
    email: localStorage.getItem('pfm-email') || '',

    page: 'home',

    selectedProject: '',

    projects: [],
    tasks: [],
    groups: [],
    categories: [],

    authMode: 'login',
    installPrompt: null,

    theme: localStorage.getItem('pfm-theme') || 'light'
};

// ==========================================
// THEME CLAIR / SOMBRE
// ==========================================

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
            state.theme === 'dark' ? 'light' : 'dark';

        localStorage.setItem('pfm-theme', state.theme);

        applyTheme();
        bindThemeButton();
    };
}

applyTheme();

// ==========================================
// CONFIGURATION DES DONNEES
// ==========================================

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

// ==========================================
// FONCTIONS UTILITAIRES
// ==========================================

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

const sameId = (a, b) =>
    a != null &&
    b != null &&
    String(a) === String(b);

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

// ==========================================
// COMMUNICATION AVEC L'API
// ==========================================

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
            `Impossible de joindre l’API à ${
                API_BASE || 'localhost:8080'
            }. Vérifiez le réseau et l’autorisation CORS du backend.`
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
            state.email = '';

            localStorage.removeItem('pfm-token');
            localStorage.removeItem('pfm-email');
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

// ==========================================
// PAGE DE CONNEXION ET INSCRIPTION
// ==========================================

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
                            minlength="${
        registering ? '12' : '1'
    }"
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

            const button = event.currentTarget.querySelector(
                'button[type=submit]'
            );

            button.disabled = true;

            button.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2"></span>
            Connexion…
        `;

            const email = document
                .querySelector('#auth-email')
                .value.trim();

            const password = document
                .querySelector('#auth-password')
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

                button.textContent = registering
                    ? 'Créer mon compte'
                    : 'Se connecter';
            }
        };
}

// ==========================================
// CHARGEMENT DES DONNEES
// ==========================================

async function loadData() {
    app.innerHTML = `
        <main class="app-shell">
            <div class="d-flex justify-content-center py-5">
                <div class="spinner-border text-primary">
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

// ==========================================
// CARTE D'UN ELEMENT
// ==========================================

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
                    ${
        esc(
            item.name ||
            `${info.label} ${item.id}`
        )
    }
                </h3>

                <p>
                    ${
        esc(
            item.description ||
            'Aucune description'
        )
    }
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

// ==========================================
// LISTE DES ELEMENTS
// ==========================================

function listSection(kind, items, limit = 100) {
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

// ==========================================
// PAGE ACCUEIL : STATISTIQUES UNIQUEMENT
// ==========================================

function renderHomeStatistics() {

    // Compter les tâches par projet
    const countTasksByProject = projectId => {
        return state.tasks.filter(task =>
            sameId(task.projectId, projectId)
        ).length;
    };

    // Compter les tâches par catégorie
    const countTasksByCategory = categoryId => {
        return state.tasks.filter(task => {

            const project = state.projects.find(
                project =>
                    sameId(project.id, task.projectId)
            );

            return project &&
                sameId(
                    project.categoryId,
                    categoryId
                );

        }).length;
    };

    // Compter les tâches par groupe
    const countTasksByGroup = groupId => {
        return state.tasks.filter(task => {

            const project = state.projects.find(
                project =>
                    sameId(project.id, task.projectId)
            );

            if (!project) return false;

            const category = state.categories.find(
                category =>
                    sameId(
                        category.id,
                        project.categoryId
                    )
            );

            return category &&
                sameId(
                    category.groupId,
                    groupId
                );

        }).length;
    };

    // Générer une section de statistiques
    function statisticsSection(title, icon, rows) {

        return `
            <section class="mb-4">

                <div class="section-head">

                    <h2>
                        ${icon} ${esc(title)}
                    </h2>

                </div>

                ${
            rows.length
                ? `
                            <div class="item-list">

                                ${
                    rows.map(row => `
                                        <article class="item-card">

                                            <div class="item-glyph">
                                                ${icon}
                                            </div>

                                            <div class="item-body">

                                                <h3>
                                                    ${esc(row.name)}
                                                </h3>

                                                <p>
                                                    Nombre de tâches
                                                </p>

                                            </div>

                                            <span class="badge text-bg-primary">

                                                ${row.count}

                                            </span>

                                        </article>
                                    `).join('')
                }

                            </div>
                        `
                : `
                            <div class="empty-state">
                                Aucune donnée disponible.
                            </div>
                        `
        }

            </section>
        `;
    }

    // Statistiques par groupe
    const byGroup = state.groups.map(group => ({
        name: group.name,
        count: countTasksByGroup(group.id)
    }));

    // Statistiques par catégorie
    const byCategory = state.categories.map(category => ({
        name: category.name,
        count: countTasksByCategory(category.id)
    }));

    // Statistiques par projet
    const byProject = state.projects.map(project => ({
        name: project.name,
        count: countTasksByProject(project.id)
    }));

    return `

        <div class="welcome">

            <div class="eyebrow">
                Votre espace de travail
            </div>

            <h1>
                Bonjour
                ${
        state.email
            ? `, ${esc(state.email.split('@')[0])}`
            : ''
    }

                <span class="text-primary">✦</span>

            </h1>

            <p>
                Consultez les statistiques de vos tâches.
            </p>

        </div>

        <div class="summary-grid">

            <div class="summary-card">

                <span class="summary-icon">✓</span>

                <span>Total des tâches</span>

                <strong>
                    ${state.tasks.length}
                </strong>

            </div>

            <div class="summary-card">

                <span class="summary-icon">◈</span>

                <span>Projets</span>

                <strong>
                    ${state.projects.length}
                </strong>

            </div>

            <div class="summary-card">

                <span class="summary-icon">◇</span>

                <span>Catégories</span>

                <strong>
                    ${state.categories.length}
                </strong>

            </div>

            <div class="summary-card">

                <span class="summary-icon">◎</span>

                <span>Groupes</span>

                <strong>
                    ${state.groups.length}
                </strong>

            </div>

        </div>

        <div class="section-head mt-4">

            <h2>
                Statistiques des tâches
            </h2>

        </div>

        ${
        statisticsSection(
            'Par groupe',
            '◎',
            byGroup
        )
    }

        ${
        statisticsSection(
            'Par catégorie',
            '◇',
            byCategory
        )
    }

        ${
        statisticsSection(
            'Par projet',
            '◈',
            byProject
        )
    }

    `;
}

// ==========================================
// PAGE TACHES : FILTRE PAR PROJET
// ==========================================

function renderTasksPage() {

    // Filtrer les tâches selon le projet sélectionné
    const filteredTasks =
        state.selectedProject === ''
            ? state.tasks
            : state.tasks.filter(task =>
                sameId(
                    task.projectId,
                    state.selectedProject
                )
            );

    // Nom du projet sélectionné
    const selectedProject = state.projects.find(
        project =>
            sameId(
                project.id,
                state.selectedProject
            )
    );

    return `

        <div class="welcome">

            <div class="eyebrow">
                Gestion des tâches
            </div>

            <h1>
                Mes tâches
                <span class="text-primary">✓</span>
            </h1>

            <p>
                Consultez et organisez vos tâches par projet.
            </p>

        </div>

        <!-- FILTRE PAR PROJET -->

        <div class="card shadow-sm mb-4">

            <div class="card-body">

                <label
                    for="projectFilter"
                    class="form-label fw-bold">

                    ◈ Filtrer par projet

                </label>

                <select
                    id="projectFilter"
                    class="form-select">

                    <option value="">

                        Tous les projets

                    </option>

                    ${
        state.projects.map(project => `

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

                        `).join('')
    }

                </select>

            </div>

        </div>

        <!-- NOMBRE DE TACHES -->

        <div class="alert alert-info" role="status">

            <div class="d-flex justify-content-between align-items-center">

                <div>

                    Nombre de tâches

                    ${
        selectedProject
            ? ` — ${esc(selectedProject.name)}`
            : ''
    }

                </div>

                <strong>

                    ${filteredTasks.length}

                </strong>

            </div>

        </div>

        <!-- LISTE DES TACHES FILTREES -->

        ${
        listSection(
            'tasks',
            filteredTasks,
            filteredTasks.length
        )
    }

    `;
}

// ==========================================
// INTERFACE PRINCIPALE
// ==========================================

function renderShell(error = '') {

    const pageTitles = {

        home: 'Accueil',

        tasks: 'Tâches',

        projects: 'Projets',

        categories: 'Catégories'

    };

    // Choix de la page à afficher

    let display = '';

    if (state.page === 'home') {

        display = renderHomeStatistics();

    } else if (state.page === 'tasks') {

        display = renderTasksPage();

    } else if (state.page === 'projects') {

        display = listSection(
            'projects',
            state.projects,
            100
        );

    } else if (state.page === 'categories') {

        display = listSection(
            'categories',
            state.categories,
            100
        );

    } else {

        state.page = 'home';

        display = renderHomeStatistics();
    }

    // Construction de l'interface

    app.innerHTML = `

        <div class="app-shell">

            <!-- BARRE SUPERIEURE -->

            <header class="topbar">

                <div class="brand">

                    <span class="brand-mark">P</span>

                    <span>Project Flow</span>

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

            <!-- MESSAGE D'ERREUR -->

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

            <!-- CONTENU PRINCIPAL -->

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

    // Activation du thème

    bindThemeButton();

    // ======================================
    // EVENEMENT DU FILTRE PAR PROJET
    // ======================================

    const projectFilter =
        document.querySelector('#projectFilter');

    if (projectFilter) {

        projectFilter.addEventListener(
            'change',
            event => {

                state.selectedProject =
                    event.target.value;

                renderShell();

            }
        );

    }

    // Navigation entre les pages

    document
        .querySelectorAll('[data-nav]')
        .forEach(button => {

            button.onclick = () => {

                state.page =
                    button.dataset.nav;

                renderShell();

            };

        });

    // Deconnexion

    document.querySelector('#logout').onclick = () => {

        state.token = '';

        state.email = '';

        state.selectedProject = '';

        state.page = 'home';

        state.projects = [];

        state.tasks = [];

        state.groups = [];

        state.categories = [];

        localStorage.removeItem('pfm-token');

        localStorage.removeItem('pfm-email');

        authView();

    };

    // Rechargement en cas d'erreur

    document
        .querySelector('#retry')
        ?.addEventListener('click', loadData);

    // Ajouter un element

    document
        .querySelectorAll('[data-new]')
        .forEach(button => {

            button.onclick = () => {

                editItem(
                    button.dataset.new
                );

            };

        });

    // Modifier un element

    document
        .querySelectorAll('[data-edit]')
        .forEach(button => {

            button.onclick = () => {

                editItem(
                    button.dataset.edit,
                    button.dataset.id
                );

            };

        });

    // Supprimer un element

    document
        .querySelectorAll('[data-delete]')
        .forEach(button => {

            button.onclick = () => {

                deleteItem(
                    button.dataset.delete,
                    button.dataset.id
                );

            };

        });

    bindInstallButton();
}

// ==========================================
// INSTALLATION PWA
// ==========================================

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

                ? 'Dans Chrome, ouvrez le menu puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'

                : 'L’installation PWA exige HTTPS.'

        );
    };
}

// ==========================================
// CREATION DES CHAMPS DE FORMULAIRE
// ==========================================

function fieldFor(field, value = '') {

    const labels = {

        name: 'Nom',

        description: 'Description',

        categoryId: 'ID de catégorie',

        projectId: 'ID de projet',

        groupId: 'ID de groupe'

    };

    const label = labels[field] || field;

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

    if (type === 'textarea') {

        return `

            <div class="mb-3">

                <label
                    class="form-label"
                    for="field-${field}">

                    ${label}

                </label>

                <textarea
                    class="form-control"
                    id="field-${field}"
                    name="${field}"
                    rows="3">

                    ${esc(value)}

                </textarea>

            </div>

        `;

    }

    return `

        <div class="mb-3">

            <label
                class="form-label"
                for="field-${field}">

                ${label}

                ${required ? '*' : ''}

            </label>

            <input
                class="form-control"
                id="field-${field}"
                name="${field}"
                type="${type}"
                value="${esc(value)}"
                ${required}>

        </div>

    `;
}

// ==========================================
// GENERATION DU PROCHAIN ID
// ==========================================

function nextId(kind) {

    return Math.max(

        0,

        ...state[kind].map(

            item => Number(item.id) || 0

        )

    ) + 1;

}

// ==========================================
// CHAMPS GROUPE / CATEGORIE / PROJET
// ==========================================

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

        <!-- GROUPE -->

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
            sameId(
                group.id,
                currentGroupId
            )
                ? 'selected'
                : ''
        }>

                            ${esc(group.name)}

                        </option>

                    `).join('')
    }

            </select>

        </div>

        <!-- CATEGORIE -->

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

        <!-- PROJET -->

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

// ==========================================
// AJOUT ET MODIFICATION D'UN ELEMENT
// ==========================================

async function editItem(kind, id = '') {

    const info = meta[kind];

    const existing =

        id !== '' && id != null

            ? state[kind].find(

                item => sameId(item.id, id)

            )

            : null;

    document.querySelector('#modal-title')
        .textContent =

        `${
            existing ? 'Modifier' : 'Ajouter'
        } ${info.label.toLowerCase()}`;

    // Création des champs

    document.querySelector('#modal-fields')
        .innerHTML =

        info.fields

            .filter(field =>

                field !== 'id' &&

                !(
                    kind === 'tasks' &&

                    field === 'projectId'
                )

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

    // ======================================
    // FILTRES DEPENDANTS POUR LES TACHES
    // Groupe → Catégorie → Projet
    // ======================================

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

        // Actualiser les catégories

        const refreshCategories =

            (selected = '') => {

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

                    ${
                    categories.map(category => `

                            <option value="${esc(category.id)}">

                                ${esc(category.name)}

                            </option>

                        `).join('')
                }

                `;

                if (

                    selected !== '' &&

                    categories.some(category =>

                        sameId(
                            category.id,
                            selected
                        )

                    )

                ) {

                    categorySelect.value =
                        String(selected);

                }

            };

        // Actualiser les projets

        const refreshProjects =

            (selected = '') => {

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

                        Choisir un projet…

                    </option>

                    ${
                    projects.map(project => `

                            <option value="${esc(project.id)}">

                                ${esc(project.name)}

                                ${
                        project.description

                            ? ` — ${esc(
                                project.description.slice(0, 55)
                            )}`

                            : ''
                    }

                            </option>

                        `).join('')
                }

                `;

                if (

                    selected !== '' &&

                    projects.some(project =>

                        sameId(
                            project.id,
                            selected
                        )

                    )

                ) {

                    projectSelect.value =
                        String(selected);

                }

            };

        // Valeurs initiales

        refreshCategories(

            currentCategory?.id ?? ''

        );

        refreshProjects(

            existing?.projectId ??

            state.selectedProject ??

            ''

        );

        // Changement du groupe

        groupSelect.addEventListener(

            'change',

            () => {

                refreshCategories();

                refreshProjects();

            }

        );

        // Changement de la catégorie

        categorySelect.addEventListener(

            'change',

            () => {

                refreshProjects();

            }

        );

    }

    // Affichage de la fenêtre

    const modal =

        bootstrap.Modal.getOrCreateInstance(

            document.querySelector('#item-modal')

        );

    modal.show();

    // ======================================
    // ENREGISTREMENT
    // ======================================

    document.querySelector('#item-form')
        .onsubmit = async event => {

        event.preventDefault();

        const form = new FormData(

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
                    existing
                        ? `/${encodeURIComponent(existing.id)}`
                        : ''
                }`,

                {

                    method:

                        existing ? 'PUT' : 'POST',

                    body: JSON.stringify(body)

                }

            );

            modal.hide();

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

// ==========================================
// SUPPRESSION D'UN ELEMENT
// ==========================================

async function deleteItem(kind, id) {

    const item =

        state[kind].find(

            row => sameId(row.id, id)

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

            `${
                meta[kind].path
            }/${encodeURIComponent(id)}`,

            {

                method: 'DELETE'

            }

        );

        toast(

            'Élément supprimé.'

        );

        await loadData();

    } catch (error) {

        toast(

            error.message,

            true

        );

    }

}

// ==========================================
// SERVICE WORKER
// ==========================================

if ('serviceWorker' in navigator) {

    window.addEventListener(

        'load',

        () => {

            navigator.serviceWorker

                .register('/service-worker.js')

                .catch(() => {});

        }

    );

}

// ==========================================
// EVENEMENT INSTALLATION PWA
// ==========================================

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

// ==========================================
// DEMARRAGE DE L'APPLICATION
// ==========================================

if (state.token) {

    loadData();

} else {

    authView();

}