const app = document.querySelector('#app');

const API_BASE = import.meta.env.DEV
    ? ''
    : 'https://project-flow-api-qwgx.onrender.com';

const state = {
    token: localStorage.getItem('pfm-token') || '',
    email: localStorage.getItem('pfm-email') || '',

    page: 'home',

    // Page de détails sélectionnée
    detail: null,

    // Historique des pages de détails
    detailHistory: [],

    selectedProject: '',
    selectedCategory: '',
    selectedGroup: '',

    projects: [],
    tasks: [],
    groups: [],
    categories: [],

    authMode: 'login',
    installPrompt: null,

    theme:
        localStorage.getItem('pfm-theme') || 'light'
};


// ==========================================
// THEME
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

    button.title =
        button.getAttribute('aria-label');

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


// ==========================================
// CONFIGURATION DES ELEMENTS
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
        : (
            value?.content ||
            value?.items ||
            []
        );


function sameId(a, b) {

    return String(a) === String(b);
}


function plural(count, singular, pluralWord) {

    return count > 1
        ? pluralWord
        : singular;
}


// ==========================================
// NOTIFICATIONS
// ==========================================

function toast(message, bad = false) {

    const el = document.createElement('div');

    el.className = `
        toast align-items-center border-0
        ${
        bad
            ? 'text-bg-danger'
            : 'text-bg-dark'
    }
    `;

    el.role = 'status';

    el.innerHTML = `

        <div class="d-flex">

            <div class="toast-body">

                ${esc(message)}

            </div>

            <button
                type="button"
                class="btn-close btn-close-white
                       me-2 m-auto"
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
// REQUETES API
// ==========================================

async function request(path, options = {}) {

    const headers = {

        Accept: 'application/json',

        ...(options.body
            ? {
                'Content-Type': 'application/json'
            }
            : {}),

        ...(state.token
            ? {
                Authorization:
                    `Bearer ${state.token}`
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


// ==========================================
// PAGE AUTHENTIFICATION
// ==========================================

function authView() {

    const registering =
        state.authMode === 'register';


    app.innerHTML = `

        <main class="auth-wrap">

            <section class="card auth-card">

                <div
                    class="d-flex justify-content-between
                           align-items-center">

                    <div class="brand">

                        <span class="brand-mark">

                            P

                        </span>

                        <span>

                            Project Flow

                        </span>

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

                    <span class="text-primary">

                        .

                    </span>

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
                        class="btn btn-link p-0
                               text-decoration-none"
                        id="auth-toggle">

                        ${
        registering
            ? 'Se connecter'
            : 'Créer un compte'
    }

                    </button>

                </div>


                <p
                    class="small text-secondary
                           text-center mt-4 mb-0">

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

                <span
                    class="spinner-border
                           spinner-border-sm me-2">

                </span>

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
                    `/auth/${
                        registering
                            ? 'register'
                            : 'login'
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
                    document.querySelector(
                        '#auth-error'
                    );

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

            <div
                class="d-flex justify-content-center
                       py-5">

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
                    `${meta[key].path}` +
                    `?page=0&size=100&sort=id,desc`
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


// ==========================================
// OUVRIR UNE PAGE DE DETAILS
// ==========================================

function openDetails(kind, id) {

    if (!meta[kind]) return;


    // Conserver la fiche précédente

    if (state.detail) {

        state.detailHistory.push({

            ...state.detail

        });
    }


    state.detail = {

        kind,
        id

    };


    renderShell();

    window.scrollTo(0, 0);
}


// ==========================================
// RETOUR DEPUIS UNE PAGE DE DETAILS
// ==========================================

function closeDetails() {

    if (state.detailHistory.length) {

        state.detail =
            state.detailHistory.pop();

    } else {

        state.detail = null;
    }


    renderShell();

    window.scrollTo(0, 0);
}


// ==========================================
// CARD CLIQUABLE
// ==========================================

function card(kind, item) {

    const info = meta[kind];


    const relation =

        kind === 'tasks'

            ? state.projects.find(
                x => sameId(
                    x.id,
                    item.projectId
                )
            )?.name

            : kind === 'projects'

                ? state.categories.find(
                    x => sameId(
                        x.id,
                        item.categoryId
                    )
                )?.name

                : kind === 'categories'

                    ? state.groups.find(
                        x => sameId(
                            x.id,
                            item.groupId
                        )
                    )?.name

                    : '';


    return `

        <article class="item-card">

            <div class="item-glyph">

                ${info.icon}

            </div>


            <div
                class="item-body"
                data-detail="${kind}"
                data-id="${esc(item.id)}"
                role="button"
                tabindex="0"
                style="cursor:pointer"
                aria-label="Voir les détails de ${esc(item.name)}">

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


                <div class="mt-2">

                    <span class="text-primary small">

                        Voir les détails →

                    </span>

                </div>

            </div>


            <div class="item-actions">

                <button
                    class="icon-btn"
                    data-edit="${kind}"
                    data-id="${esc(item.id)}"
                    aria-label="Modifier"
                    title="Modifier">

                    ✎

                </button>


                <button
                    class="icon-btn"
                    data-delete="${kind}"
                    data-id="${esc(item.id)}"
                    aria-label="Supprimer"
                    title="Supprimer">

                    ×

                </button>

            </div>

        </article>
    `;
}


// ==========================================
// LISTE DES ELEMENTS
// ==========================================

function listSection(kind, items, limit = 4) {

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

                        ${filtered.map(

                item => card(kind, item)

            ).join('')}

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
// STATISTIQUES DE L'ACCUEIL
// ==========================================

function renderHomeStatistics() {


    // 1. PAR PROJET

    const byProject = state.projects.map(

        project => {

            const tasks = state.tasks.filter(

                task => sameId(

                    task.projectId,
                    project.id

                )

            );


            return {

                id: project.id,

                kind: 'projects',

                name: project.name,

                tasks: tasks.length

            };
        }
    );


    // 2. PAR CATEGORIE

    const byCategory = state.categories.map(

        category => {

            const projects = state.projects.filter(

                project => sameId(

                    project.categoryId,
                    category.id

                )

            );


            const tasks = state.tasks.filter(

                task => projects.some(

                    project => sameId(

                        project.id,
                        task.projectId

                    )

                )

            );


            return {

                id: category.id,

                kind: 'categories',

                name: category.name,

                tasks: tasks.length,

                projects: projects.length

            };
        }
    );


    // 3. PAR GROUPE

    const byGroup = state.groups.map(

        group => {

            const categories = state.categories.filter(

                category => sameId(

                    category.groupId,
                    group.id

                )

            );


            const projects = state.projects.filter(

                project => categories.some(

                    category => sameId(

                        category.id,
                        project.categoryId

                    )

                )

            );


            const tasks = state.tasks.filter(

                task => projects.some(

                    project => sameId(

                        project.id,
                        task.projectId

                    )

                )

            );


            return {

                id: group.id,

                kind: 'groups',

                name: group.name,

                tasks: tasks.length,

                projects: projects.length,

                categories: categories.length

            };
        }
    );


    // AFFICHAGE D'UNE SECTION

    function section(title, rows) {

        return `

            <section class="mb-4">

                <h3 class="h5 mb-3">

                    ${esc(title)}

                </h3>


                ${
            rows.length

                ? `

                            <div class="item-list">

                                ${rows.map(item => `

                                    <div
                                        class="item-card"
                                        data-detail="${item.kind}"
                                        data-id="${esc(item.id)}"
                                        role="button"
                                        tabindex="0"
                                        style="cursor:pointer"
                                        aria-label="Voir les détails de ${esc(item.name)}">

                                        <div class="item-body">

                                            <strong>

                                                ${esc(item.name)}

                                            </strong>


                                            <div
                                                class="text-primary
                                                       small mt-2">

                                                Voir les détails →

                                            </div>

                                        </div>


                                        <div
                                            class="d-flex flex-wrap
                                                   gap-2
                                                   justify-content-end">

                                            <span
                                                class="badge
                                                       text-bg-primary">

                                                ${item.tasks}

                                                ${plural(

                    item.tasks,
                    'tâche',
                    'tâches'

                )}

                                            </span>


                                            ${
                    item.projects !==
                    undefined

                        ? `

                                                        <span
                                                            class="badge
                                                            text-bg-success">

                                                            ${item.projects}

                                                            ${plural(

                            item.projects,
                            'projet',
                            'projets'

                        )}

                                                        </span>

                                                    `

                        : ''
                }


                                            ${
                    item.categories !==
                    undefined

                        ? `

                                                        <span
                                                            class="badge
                                                            text-bg-warning">

                                                            ${item.categories}

                                                            ${plural(

                            item.categories,
                            'catégorie',
                            'catégories'

                        )}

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
    }


    return `

        <h1 class="h4 mb-4">

            Statistiques

        </h1>


        ${section('Par projet', byProject)}

        ${section('Par catégorie', byCategory)}

        ${section('Par groupe', byGroup)}

    `;
}


// ==========================================
// PAGE TACHES
// FILTRE PAR PROJET
// ==========================================

function renderTasksPage() {

    const filteredTasks =

        state.selectedProject === ''

            ? state.tasks

            : state.tasks.filter(

                task => sameId(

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


        <div class="alert alert-info">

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


// ==========================================
// PAGE PROJETS
// FILTRE PAR CATEGORIE
// ==========================================

function renderProjectsPage() {

    const filteredProjects =

        state.selectedCategory === ''

            ? state.projects

            : state.projects.filter(

                project => sameId(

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


        <div class="alert alert-info">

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


// ==========================================
// PAGE CATEGORIES
// FILTRE PAR GROUPE
// ==========================================

function renderCategoriesPage() {

    const filteredCategories =

        state.selectedGroup === ''

            ? state.categories

            : state.categories.filter(

                category => sameId(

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


        <div class="alert alert-info">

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


// ==========================================
// DONNEES ASSOCIEES AUX DETAILS
// ==========================================

function getDetailsData(kind, item) {

    let group = null;

    let category = null;

    let project = null;

    let categories = [];

    let projects = [];

    let tasks = [];


    // DETAILS TACHE

    if (kind === 'tasks') {

        project = state.projects.find(

            p => sameId(

                p.id,

                item.projectId

            )

        );


        category = state.categories.find(

            c => sameId(

                c.id,

                project?.categoryId

            )

        );


        group = state.groups.find(

            g => sameId(

                g.id,

                category?.groupId

            )

        );
    }


    // DETAILS PROJET

    if (kind === 'projects') {

        category = state.categories.find(

            c => sameId(

                c.id,

                item.categoryId

            )

        );


        group = state.groups.find(

            g => sameId(

                g.id,

                category?.groupId

            )

        );


        tasks = state.tasks.filter(

            t => sameId(

                t.projectId,

                item.id

            )

        );
    }


    // DETAILS CATEGORIE

    if (kind === 'categories') {

        group = state.groups.find(

            g => sameId(

                g.id,

                item.groupId

            )

        );


        projects = state.projects.filter(

            p => sameId(

                p.categoryId,

                item.id

            )

        );


        tasks = state.tasks.filter(

            t => projects.some(

                p => sameId(

                    p.id,

                    t.projectId

                )

            )

        );
    }


    // DETAILS GROUPE

    if (kind === 'groups') {

        categories = state.categories.filter(

            c => sameId(

                c.groupId,

                item.id

            )

        );


        projects = state.projects.filter(

            p => categories.some(

                c => sameId(

                    c.id,

                    p.categoryId

                )

            )

        );


        tasks = state.tasks.filter(

            t => projects.some(

                p => sameId(

                    p.id,

                    t.projectId

                )

            )

        );
    }


    return {

        group,

        category,

        project,

        categories,

        projects,

        tasks

    };
}


// ==========================================
// LIGNE D'INFORMATION DES DETAILS
// ==========================================

function detailInfo(label, value) {

    return `

        <div
            class="d-flex justify-content-between
                   align-items-center py-3
                   border-bottom gap-3">

            <span class="text-secondary">

                ${esc(label)}

            </span>

            <strong class="text-end">

                ${esc(value ?? 'Non défini')}

            </strong>

        </div>
    `;
}


// ==========================================
// STATISTIQUE DANS UNE FICHE
// ==========================================

function detailStat(label, value, icon, color) {

    return `

        <div
            class="card p-3"
            style="min-width:0">

            <div class="fs-4">

                ${icon}

            </div>


            <div
                class="fs-3 fw-bold text-${color}">

                ${value}

            </div>


            <div class="small text-secondary">

                ${esc(label)}

            </div>

        </div>
    `;
}


// ==========================================
// LISTE DES ELEMENTS ASSOCIES
// ==========================================

function detailList(title, kind, items) {

    return `

        <section class="mt-4">

            <h2 class="h5 mb-3">

                ${esc(title)}

                <span class="badge text-bg-secondary">

                    ${items.length}

                </span>

            </h2>


            ${
        items.length

            ? `

                        <div class="item-list">

                            ${items.map(

                item => card(kind, item)

            ).join('')}

                        </div>

                    `

            : `

                        <div class="empty-state">

                            Aucun élément associé.

                        </div>

                    `
    }

        </section>
    `;
}


// ==========================================
// PAGE DE DETAILS COMPLETE
// TACHES / PROJETS / CATEGORIES / GROUPES
// ==========================================

function renderDetailPage() {

    if (!state.detail) return '';


    const { kind, id } = state.detail;

    const info = meta[kind];

    const item = state[kind].find(

        row => sameId(

            row.id,

            id

        )

    );


    // ELEMENT INTROUVABLE

    if (!item) {

        return `

            <button
                class="btn btn-outline-secondary mb-4"
                data-back-details>

                ← Retour

            </button>


            <div class="empty-state">

                <h2>

                    Élément introuvable

                </h2>

                <p>

                    Cet élément a peut-être été supprimé.

                </p>

            </div>
        `;
    }


    const data = getDetailsData(

        kind,

        item

    );


    let information = '';

    let statistics = '';

    let associated = '';


    // ======================================
    // PAGE DETAILS TACHE
    // ======================================

    if (kind === 'tasks') {

        information = `

            ${detailInfo(

            'Projet',

            data.project?.name

        )}


            ${detailInfo(

            'Catégorie',

            data.category?.name

        )}


            ${detailInfo(

            'Groupe',

            data.group?.name

        )}

        `;


        associated = data.project

            ? detailList(

                'Projet associé',

                'projects',

                [data.project]

            )

            : '';
    }


    // ======================================
    // PAGE DETAILS PROJET
    // ======================================

    if (kind === 'projects') {

        information = `

            ${detailInfo(

            'Catégorie',

            data.category?.name

        )}


            ${detailInfo(

            'Groupe',

            data.group?.name

        )}

        `;


        statistics = `

            ${detailStat(

            'Tâches',

            data.tasks.length,

            '✓',

            'primary'

        )}

        `;


        associated = `

            ${
            data.category

                ? detailList(

                    'Catégorie associée',

                    'categories',

                    [data.category]

                )

                : ''

        }


            ${detailList(

            'Tâches du projet',

            'tasks',

            data.tasks

        )}

        `;
    }


    // ======================================
    // PAGE DETAILS CATEGORIE
    // ======================================

    if (kind === 'categories') {

        information = `

            ${detailInfo(

            'Groupe',

            data.group?.name

        )}

        `;


        statistics = `

            ${detailStat(

            'Projets',

            data.projects.length,

            '◈',

            'success'

        )}


            ${detailStat(

            'Tâches',

            data.tasks.length,

            '✓',

            'primary'

        )}

        `;


        associated = `

            ${
            data.group

                ? detailList(

                    'Groupe associé',

                    'groups',

                    [data.group]

                )

                : ''

        }


            ${detailList(

            'Projets de la catégorie',

            'projects',

            data.projects

        )}


            ${detailList(

            'Tâches de la catégorie',

            'tasks',

            data.tasks

        )}

        `;
    }


    // ======================================
    // PAGE DETAILS GROUPE
    // ======================================

    if (kind === 'groups') {

        statistics = `

            ${detailStat(

            'Catégories',

            data.categories.length,

            '◇',

            'warning'

        )}


            ${detailStat(

            'Projets',

            data.projects.length,

            '◈',

            'success'

        )}


            ${detailStat(

            'Tâches',

            data.tasks.length,

            '✓',

            'primary'

        )}

        `;


        associated = `

            ${detailList(

            'Catégories du groupe',

            'categories',

            data.categories

        )}


            ${detailList(

            'Projets du groupe',

            'projects',

            data.projects

        )}


            ${detailList(

            'Tâches du groupe',

            'tasks',

            data.tasks

        )}

        `;
    }


    // ======================================
    // AFFICHAGE FINAL DE LA FICHE
    // ======================================

    return `

        <div
            class="detail-page"
            style="max-width:900px;
                   margin:auto;
                   padding-bottom:40px">


            <!-- BOUTON RETOUR -->

            <button
                class="btn btn-outline-secondary mb-4"
                data-back-details>

                ← Retour

            </button>


            <!-- ENTETE DE LA FICHE -->

            <section
                class="card p-4 mb-4"
                style="border-radius:18px">

                <div
                    class="d-flex align-items-center
                           gap-3 mb-3">

                    <div
                        class="item-glyph"
                        style="font-size:32px">

                        ${info.icon}

                    </div>


                    <div>

                        <div
                            class="text-secondary small">

                            ${info.label}

                        </div>


                        <h1 class="h3 mb-0">

                            ${esc(

        item.name ||

        `${info.label} ${item.id}`

    )}

                        </h1>

                    </div>

                </div>


                <div class="text-secondary mb-4">

                    ID : ${esc(item.id)}

                </div>


                <div class="d-flex flex-wrap gap-2">

                    <button
                        class="btn btn-primary"
                        data-edit="${kind}"
                        data-id="${esc(item.id)}">

                        ✎ Modifier

                    </button>


                    <button
                        class="btn btn-outline-danger"
                        data-delete="${kind}"
                        data-id="${esc(item.id)}">

                        × Supprimer

                    </button>

                </div>

            </section>


            <!-- DESCRIPTION -->

            <section
                class="card p-4 mb-4"
                style="border-radius:18px">

                <h2 class="h5">

                    Description

                </h2>


                <p
                    class="text-secondary mb-0"
                    style="white-space:pre-wrap">

                    ${esc(

        item.description ||

        'Aucune description'

    )}

                </p>

            </section>


            <!-- INFORMATIONS GENERALES -->

            <section
                class="card p-4 mb-4"
                style="border-radius:18px">

                <h2 class="h5">

                    Informations générales

                </h2>


                ${detailInfo(

        'Type',

        info.label

    )}


                ${detailInfo(

        'Identifiant',

        item.id

    )}


                ${information}

            </section>


            <!-- STATISTIQUES -->

            ${
        statistics

            ? `

                        <section class="mb-4">

                            <h2 class="h5 mb-3">

                                Statistiques

                            </h2>


                            <div
                                class="d-grid gap-2"
                                style="
                                    grid-template-columns:
                                    repeat(
                                        auto-fit,
                                        minmax(100px, 1fr)
                                    )
                                ">

                                ${statistics}

                            </div>

                        </section>

                    `

            : ''
    }


            <!-- CARDS DES ELEMENTS ASSOCIES -->

            ${associated}


        </div>
    `;
}


// ==========================================
// STRUCTURE PRINCIPALE DE L'APPLICATION
// ==========================================

function renderShell(error = '') {

    const pageTitles = {

        home: 'Accueil',

        tasks: 'Tâches',

        projects: 'Projets',

        categories: 'Catégories',

        groups: 'Groupes'

    };


    const display =

        state.detail

            ? renderDetailPage()

            : state.page === 'home'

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


                <div
                    class="d-flex align-items-center
                           gap-2">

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

                        ${
        state.detail

            ? 'Détails'

            : pageTitles[state.page]

    }

                    </h2>


                    <button
                        class="btn btn-sm
                               btn-outline-secondary"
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

                ${[

        ['home', '⌂', 'Accueil'],

        ['tasks', '✓', 'Tâches'],

        ['projects', '◈', 'Projets'],

        ['categories', '◇', 'Catégories']

    ].map(([key, icon, label]) => `

                    <button
                        class="nav-button
                            ${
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


        <!-- FORMULAIRE MODAL -->

        <div
            class="modal fade"
            id="item-modal"
            tabindex="-1"
            aria-hidden="true">

            <div
                class="modal-dialog
                       modal-dialog-centered">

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


    // ======================================
    // OUVERTURE DES DETAILS
    // ======================================

    document
        .querySelectorAll('[data-detail]')
        .forEach(element => {

            element.onclick = () => {

                openDetails(

                    element.dataset.detail,

                    element.dataset.id

                );

            };


            element.onkeydown = event => {

                if (

                    event.key === 'Enter' ||

                    event.key === ' '

                ) {

                    event.preventDefault();

                    openDetails(

                        element.dataset.detail,

                        element.dataset.id

                    );

                }
            };

        });


    // ======================================
    // BOUTON RETOUR DES DETAILS
    // ======================================

    document
        .querySelectorAll('[data-back-details]')
        .forEach(button => {

            button.onclick = closeDetails;

        });


    // ======================================
    // FILTRE DES TACHES
    // ======================================

    document
        .querySelector('#projectFilter')
        ?.addEventListener(

            'change',

            event => {

                state.selectedProject =

                    event.target.value;

                renderShell();

            }

        );


    // ======================================
    // FILTRE DES PROJETS
    // ======================================

    document
        .querySelector('#categoryFilter')
        ?.addEventListener(

            'change',

            event => {

                state.selectedCategory =

                    event.target.value;

                renderShell();

            }

        );


    // ======================================
    // FILTRE DES CATEGORIES
    // ======================================

    document
        .querySelector('#groupFilter')
        ?.addEventListener(

            'change',

            event => {

                state.selectedGroup =

                    event.target.value;

                renderShell();

            }

        );


    // ======================================
    // NAVIGATION
    // ======================================

    document
        .querySelectorAll('[data-nav]')
        .forEach(button => {

            button.onclick = () => {

                state.page =

                    button.dataset.nav;


                state.detail = null;


                state.detailHistory = [];


                renderShell();


                window.scrollTo(0, 0);

            };

        });


    // ======================================
    // DECONNEXION
    // ======================================

    document.querySelector('#logout').onclick = () => {

        state.token = '';

        state.email = '';

        state.selectedProject = '';

        state.selectedCategory = '';

        state.selectedGroup = '';

        state.page = 'home';

        state.detail = null;

        state.detailHistory = [];

        state.projects = [];

        state.tasks = [];

        state.categories = [];

        state.groups = [];


        localStorage.removeItem('pfm-token');

        localStorage.removeItem('pfm-email');


        authView();

    };


    // ======================================
    // REESSAYER
    // ======================================

    document
        .querySelector('#retry')
        ?.addEventListener(

            'click',

            loadData

        );


    // ======================================
    // AJOUTER
    // ======================================

    document
        .querySelectorAll('[data-new]')
        .forEach(button => {

            button.onclick = () =>

                editItem(

                    button.dataset.new

                );

        });


    // ======================================
    // MODIFIER
    // ======================================

    document
        .querySelectorAll('[data-edit]')
        .forEach(button => {

            button.onclick = () =>

                editItem(

                    button.dataset.edit,

                    button.dataset.id

                );

        });


    // ======================================
    // SUPPRIMER
    // ======================================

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


// ==========================================
// INSTALLATION DE L'APPLICATION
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

                ? 'Dans Chrome, ouvrez le menu ⋮ puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'

                : 'L’installation PWA exige HTTPS. L’adresse locale en http://192.168… permet d’utiliser l’application, mais pas de l’installer.'

        );
    };
}


// ==========================================
// CHAMPS DES FORMULAIRES
// ==========================================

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


// ==========================================
// GENERATION D'UN ID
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
// FORMULAIRE DES TACHES
// GROUPE -> CATEGORIE -> PROJET
// ==========================================

function taskProjectFields(existing) {

    const currentProject =

        state.projects.find(

            project => sameId(

                project.id,

                existing?.projectId

            )

        );


    const currentCategory =

        state.categories.find(

            category => sameId(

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

            </select>

        </div>
    `;
}


// ==========================================
// AJOUTER OU MODIFIER UN ELEMENT
// ==========================================

async function editItem(kind, id = '') {

    const info = meta[kind];


    const existing = id

        ? state[kind].find(

            item => sameId(

                item.id,

                id

            )

        )

        : null;


    document.querySelector('#modal-title').textContent =

        `${
            existing ? 'Modifier' : 'Ajouter'
        } ${info.label.toLowerCase()}`;


    document.querySelector('#modal-fields').innerHTML =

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

                field => fieldFor(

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
    // FILTRES DU FORMULAIRE DES TACHES
    // ======================================

    if (kind === 'tasks') {


        const currentProject =

            state.projects.find(

                project => sameId(

                    project.id,

                    existing?.projectId

                )

            );


        const currentCategory =

            state.categories.find(

                category => sameId(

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


        // ACTUALISER LES CATEGORIES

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


                    ${categories.map(category => `

                        <option
                            value="${esc(category.id)}">

                            ${esc(category.name)}

                        </option>

                    `).join('')}

                `;


                if (

                    selected &&

                    categories.some(

                        category => sameId(

                            category.id,

                            selected

                        )

                    )

                ) {

                    categorySelect.value =

                        String(selected);

                }
            };


        // ACTUALISER LES PROJETS

        const refreshProjects =

            (selected = '') => {


                const projects =

                    state.projects.filter(project => {


                        const category =

                            state.categories.find(

                                item => sameId(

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

                    selected &&

                    projects.some(

                        project => sameId(

                            project.id,

                            selected

                        )

                    )

                ) {

                    projectSelect.value =

                        String(selected);

                }
            };


        refreshCategories(

            existing

                ? String(

                    currentCategory?.id ?? ''

                )

                : ''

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


    // ======================================
    // OUVERTURE DU FORMULAIRE
    // ======================================

    const modal =

        bootstrap.Modal.getOrCreateInstance(

            document.querySelector('#item-modal')

        );


    modal.show();


    // ======================================
    // ENREGISTREMENT
    // ======================================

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
                            ? `/${existing.id}`
                            : ''
                    }`,

                    {

                        method: existing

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


                // La fiche reste ouverte après modification

            } catch (error) {

                toast(error.message, true);
            }
        };
}


// ==========================================
// SUPPRESSION D'UN ELEMENT
// ==========================================

async function deleteItem(kind, id) {

    const item = state[kind].find(

        row => sameId(

            row.id,

            id

        )

    );


    if (

        !confirm(

            `Supprimer « ${
                item?.name || meta[kind].label
            } » ?`

        )

    ) return;


    try {

        await request(

            `${meta[kind].path}/${
                encodeURIComponent(id)
            }`,

            {

                method: 'DELETE'

            }

        );


        // Fermer la fiche si elle est supprimée

        if (

            state.detail &&

            state.detail.kind === kind &&

            sameId(state.detail.id, id)

        ) {

            state.detail = null;

            state.detailHistory = [];
        }


        toast('Élément supprimé.');


        await loadData();

    } catch (error) {

        toast(error.message, true);
    }
}


// ==========================================
// SERVICE WORKER
// ==========================================

if ('serviceWorker' in navigator) {

    window.addEventListener(

        'load',

        () => navigator.serviceWorker

            .register('/service-worker.js')

            .catch(() => {})

    );
}


// ==========================================
// INSTALLATION PWA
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