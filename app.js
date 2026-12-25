// ==========================================
// PROJECT FLOW - APPLICATION COMPLETE
// ==========================================

const app = document.querySelector('#app');

const API_BASE = import.meta.env.DEV
    ? ''
    : 'https://project-flow-api-qwgx.onrender.com';

const state = {
    token: localStorage.getItem('pfm-token') || '',
    email: localStorage.getItem('pfm-email') || '',

    page: 'home',
    detail: null,

    selectedProject: '',
    selectedCategory: '',
    selectedGroup: '',

    projects: [],
    tasks: [],
    categories: [],
    groups: [],

    authMode: 'login',
    installPrompt: null,
    theme: localStorage.getItem('pfm-theme') || 'light'
};


// ==========================================
// CONFIGURATION DES DONNEES
// ==========================================

const meta = {

    tasks: {
        label: 'Tâche',
        plural: 'Tâches',
        icon: '✓',
        path: '/tasks',
        fields: ['id', 'name', 'description', 'projectId']
    },

    projects: {
        label: 'Projet',
        plural: 'Projets',
        icon: '◈',
        path: '/projects',
        fields: ['id', 'name', 'description', 'categoryId']
    },

    categories: {
        label: 'Catégorie',
        plural: 'Catégories',
        icon: '◇',
        path: '/categories',
        fields: ['id', 'name', 'description', 'groupId']
    },

    groups: {
        label: 'Groupe',
        plural: 'Groupes',
        icon: '◎',
        path: '/groups',
        fields: ['id', 'name', 'description']
    }

};


// ==========================================
// FONCTIONS UTILITAIRES
// ==========================================

function esc(value) {

    return String(value ?? '').replace(
        /[&<>"']/g,
        character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[character])
    );

}


function sameId(a, b) {

    return String(a) === String(b);

}


function asList(value) {

    if (Array.isArray(value)) {
        return value;
    }

    return value?.content || value?.items || [];

}


function findItem(kind, id) {

    return state[kind].find(
        item => sameId(item.id, id)
    );

}


function itemName(kind, id) {

    const item = findItem(kind, id);

    return item?.name || 'Non défini';

}


function nextId(kind) {

    return Math.max(
        0,
        ...state[kind].map(
            item => Number(item.id) || 0
        )
    ) + 1;

}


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
// COMMUNICATION AVEC L'API
// ==========================================

async function request(path, options = {}) {

    const headers = {

        ...(options.body
            ? {
                'Content-Type': 'application/json'
            }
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
            'Impossible de joindre le serveur API. Vérifiez votre connexion et la configuration CORS.'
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
                : `Erreur API : HTTP ${response.status}`
        );

    }


    if (response.status === 204) {

        return null;

    }


    return response.json();

}


// ==========================================
// NOTIFICATIONS
// ==========================================

function toast(message, isError = false) {

    const element = document.createElement('div');

    element.className =
        `alert ${isError ? 'alert-danger' : 'alert-success'} shadow`;

    element.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 9999;
    max-width: 350px;
  `;

    element.textContent = message;

    document.body.appendChild(element);

    setTimeout(
        () => element.remove(),
        3500
    );

}


// ==========================================
// PAGE DE CONNEXION / INSCRIPTION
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

          <div class="d-flex gap-2">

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
          class="error-box mb-3 d-none">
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
              placeholder="vous@exemple.com"
              required>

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
              minlength="${registering ? 12 : 1}"
              placeholder="${
        registering
            ? '12 caractères minimum'
            : 'Votre mot de passe'
    }"
              required>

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
            class="btn btn-link"
            id="auth-toggle">

            ${
        registering
            ? 'Se connecter'
            : 'Créer un compte'
    }

          </button>

        </div>


        <p class="small text-secondary text-center mt-4">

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
                    'button[type="submit"]'
                );


            button.disabled = true;

            button.textContent = 'Chargement...';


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


// ==========================================
// CHARGEMENT DES DONNEES
// ==========================================

async function loadData() {

    app.innerHTML = `

    <main class="app-shell">

      <div class="d-flex justify-content-center py-5">

        <div
          class="spinner-border text-primary"
          role="status">
        </div>

      </div>

    </main>

  `;


    try {

        const [
            projects,
            tasks,
            categories,
            groups
        ] = await Promise.all([

            request(
                '/projects?page=0&size=100&sort=id,desc'
            ),

            request(
                '/tasks?page=0&size=100&sort=id,desc'
            ),

            request(
                '/categories?page=0&size=100&sort=id,desc'
            ),

            request(
                '/groups?page=0&size=100&sort=id,desc'
            )

        ]);


        state.projects = asList(projects);

        state.tasks = asList(tasks);

        state.categories = asList(categories);

        state.groups = asList(groups);


        renderShell();


    } catch (error) {

        if (!state.token) {

            authView();

            return;

        }

        renderShell(error.message);

    }

}


// ==========================================
// CARTES AVEC ACCES AUX DETAILS
// ==========================================

function card(kind, item) {

    const info = meta[kind];

    let relation = '';


    if (kind === 'tasks') {

        relation = itemName(
            'projects',
            item.projectId
        );

    }


    if (kind === 'projects') {

        relation = itemName(
            'categories',
            item.categoryId
        );

    }


    if (kind === 'categories') {

        relation = itemName(
            'groups',
            item.groupId
        );

    }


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


        <button
          type="button"
          class="btn btn-sm btn-outline-primary mt-2"
          data-detail="${kind}"
          data-id="${esc(item.id)}">

          Voir les détails →

        </button>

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
// LISTE DES CARTES
// ==========================================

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


// ==========================================
// STATISTIQUES DE LA PAGE ACCUEIL
// ==========================================

// ==========================================
// STATISTIQUES DE LA PAGE ACCUEIL
// ==========================================


// ==========================================
// STATISTIQUES DE LA PAGE ACCUEIL
// ==========================================

function renderHomeStatistics() {

    // ----------------------------------------
    // STATISTIQUES PAR PROJET
    // ----------------------------------------

    const byProject =
        state.projects.map(project => ({

            id: project.id,

            name: project.name,

            tasks: state.tasks.filter(
                task =>
                    sameId(
                        task.projectId,
                        project.id
                    )
            ).length

        }));


    // ----------------------------------------
    // STATISTIQUES PAR CATEGORIE
    // ----------------------------------------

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

            const tasks =
                state.tasks.filter(
                    task =>
                        projects.some(
                            project =>
                                sameId(
                                    project.id,
                                    task.projectId
                                )
                        )
                );

            return {

                id: category.id,

                name: category.name,

                tasks: tasks.length,

                projects: projects.length

            };

        });


    // ----------------------------------------
    // STATISTIQUES PAR GROUPE
    // ----------------------------------------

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

            const tasks =
                state.tasks.filter(
                    task =>
                        projects.some(
                            project =>
                                sameId(
                                    project.id,
                                    task.projectId
                                )
                        )
                );

            return {

                id: group.id,

                name: group.name,

                tasks: tasks.length,

                projects: projects.length,

                categories: categories.length

            };

        });


    // ----------------------------------------
    // AFFICHAGE DES STATISTIQUES
    // ----------------------------------------

    const section = (title, rows, kind) => `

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

                    <div class="item-meta mt-2">

                      ID ${esc(item.id)}

                    </div>

                    <button
                      type="button"
                      class="btn btn-sm btn-outline-primary mt-2"
                      data-detail="${kind}"
                      data-id="${esc(item.id)}">

                      Voir les détails →

                    </button>

                  </div>


                  <div class="d-flex flex-wrap gap-2">

                    <span class="badge text-bg-primary">

                      ${item.tasks} tâche(s)

                    </span>

                    ${
                item.projects !== undefined

                    ? `

                              <span class="badge text-bg-success">

                                ${item.projects} projet(s)

                              </span>

                            `

                    : ''

            }

                    ${
                item.categories !== undefined

                    ? `

                              <span class="badge text-bg-warning">

                                ${item.categories} catégorie(s)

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


    // ----------------------------------------
    // AFFICHAGE DE LA PAGE ACCUEIL
    // ----------------------------------------

    return `

    <h1 class="h4 mb-4">

      Vue d’ensemble

    </h1>


    <!-- TOTAUX GENERAUX -->

    <div class="row g-3 mb-4">


      <!-- TOTAL DES TACHES -->

      <div class="col-12 col-sm-4">

        <div class="card h-100 border-0 shadow-sm">

          <div class="card-body">

            <div class="d-flex align-items-center justify-content-between">

              <span class="text-secondary">

                Total des tâches

              </span>

              <span class="fs-3" aria-hidden="true">

                ✓

              </span>

            </div>

            <div class="display-5 fw-bold text-primary mt-2">

              ${state.tasks.length}

            </div>

            <button
              type="button"
              class="btn btn-sm btn-outline-primary mt-2"
              data-nav="tasks">

              Voir les détails →

            </button>

          </div>

        </div>

      </div>


      <!-- TOTAL DES PROJETS -->

      <div class="col-12 col-sm-4">

        <div class="card h-100 border-0 shadow-sm">

          <div class="card-body">

            <div class="d-flex align-items-center justify-content-between">

              <span class="text-secondary">

                Total des projets

              </span>

              <span class="fs-3" aria-hidden="true">

                ◈

              </span>

            </div>

            <div class="display-5 fw-bold text-success mt-2">

              ${state.projects.length}

            </div>

            <button
              type="button"
              class="btn btn-sm btn-outline-success mt-2"
              data-nav="projects">

              Voir les détails →

            </button>

          </div>

        </div>

      </div>


      <!-- TOTAL DES CATEGORIES -->

      <div class="col-12 col-sm-4">

        <div class="card h-100 border-0 shadow-sm">

          <div class="card-body">

            <div class="d-flex align-items-center justify-content-between">

              <span class="text-secondary">

                Total des catégories

              </span>

              <span class="fs-3" aria-hidden="true">

                ◇

              </span>

            </div>

            <div class="display-5 fw-bold text-warning mt-2">

              ${state.categories.length}

            </div>

            <button
              type="button"
              class="btn btn-sm btn-outline-warning mt-2"
              data-nav="categories">

              Voir les détails →

            </button>

          </div>

        </div>

      </div>

    </div>


    <!-- STATISTIQUES PAR PROJET -->

    ${section('Par projet', byProject, 'projects')}


    <!-- STATISTIQUES PAR CATEGORIE -->

    ${section('Par catégorie', byCategory, 'categories')}


    <!-- STATISTIQUES PAR GROUPE -->

    ${section('Par groupe', byGroup, 'groups')}


  `;

}



// ==========================================
// PAGE TACHES - FILTRE PAR PROJET
// ==========================================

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
// PAGE PROJETS - FILTRE PAR CATEGORIE
// ==========================================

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


    <div class="alert alert-info">

      Nombre de projets :

      <strong>

        ${filteredProjects.length}

      </strong>

    </div>


    ${listSection(
        'projects',
        filteredProjects,
        filteredProjects.length
    )}

  `;

}


// ==========================================
// PAGE CATEGORIES - FILTRE PAR GROUPE
// ==========================================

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


    <div class="alert alert-info">

      Nombre de catégories :

      <strong>

        ${filteredCategories.length}

      </strong>

    </div>


    ${listSection(
        'categories',
        filteredCategories,
        filteredCategories.length
    )}

  `;

}


// ==========================================
// OUVRIR LES DETAILS D'UNE CARTE
// ==========================================

function openDetails(kind, id) {

    const item = findItem(kind, id);

    if (!item) {

        toast('Élément introuvable.', true);

        return;

    }


    state.detail = {

        kind,

        id

    };


    renderShell();


    window.scrollTo(0, 0);

}


// ==========================================
// FERMER LES DETAILS
// ==========================================

function closeDetails() {

    state.detail = null;

    renderShell();

}


// ==========================================
// LIGNE D'INFORMATION DES DETAILS
// ==========================================

function detailRow(label, value) {

    return `

    <div class="d-flex justify-content-between gap-3 border-bottom py-3">

      <span class="text-secondary">

        ${esc(label)}

      </span>


      <strong>

        ${esc(value ?? 'Non défini')}

      </strong>

    </div>

  `;

}


// ==========================================
// LISTES ASSOCIEES AUX DETAILS
// ==========================================

function relatedSection(title, kind, items) {

    return `

    <section class="mt-4">


      <div class="section-head">

        <h3 class="h5">

          ${esc(title)}

        </h3>


        <span class="badge text-bg-secondary">

          ${items.length}

        </span>

      </div>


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
// PAGE DETAILS COMPLETE
// ==========================================

function renderDetailsPage() {

    const { kind, id } = state.detail;

    const item = findItem(kind, id);

    if (!item) {

        return `

      <button
        class="btn btn-outline-secondary"
        id="back-details">

        ← Retour

      </button>


      <div class="empty-state mt-4">

        Élément introuvable.

      </div>

    `;

    }


    const info = meta[kind];

    let relations = '';

    let related = '';


    // ----------------------------------------
    // DETAILS D'UNE TACHE
    // ----------------------------------------

    if (kind === 'tasks') {

        const project =
            findItem(
                'projects',
                item.projectId
            );


        const category =
            project
                ? findItem(
                    'categories',
                    project.categoryId
                )
                : null;


        const group =
            category
                ? findItem(
                    'groups',
                    category.groupId
                )
                : null;


        relations = `

      ${detailRow(
            'Projet',
            project?.name
        )}

      ${detailRow(
            'Catégorie',
            category?.name
        )}

      ${detailRow(
            'Groupe',
            group?.name
        )}

    `;

    }


    // ----------------------------------------
    // DETAILS D'UN PROJET
    // ----------------------------------------

    if (kind === 'projects') {

        const category =
            findItem(
                'categories',
                item.categoryId
            );


        const group =
            category
                ? findItem(
                    'groups',
                    category.groupId
                )
                : null;


        const tasks =
            state.tasks.filter(
                task =>
                    sameId(
                        task.projectId,
                        item.id
                    )
            );


        relations = `

      ${detailRow(
            'Catégorie',
            category?.name
        )}

      ${detailRow(
            'Groupe',
            group?.name
        )}

      ${detailRow(
            'Nombre de tâches',
            tasks.length
        )}

    `;


        related += relatedSection(
            'Tâches du projet',
            'tasks',
            tasks
        );

    }


    // ----------------------------------------
    // DETAILS D'UNE CATEGORIE
    // ----------------------------------------

    if (kind === 'categories') {

        const group =
            findItem(
                'groups',
                item.groupId
            );


        const projects =
            state.projects.filter(
                project =>
                    sameId(
                        project.categoryId,
                        item.id
                    )
            );


        const tasks =
            state.tasks.filter(
                task =>
                    projects.some(
                        project =>
                            sameId(
                                project.id,
                                task.projectId
                            )
                    )
            );


        relations = `

      ${detailRow(
            'Groupe',
            group?.name
        )}

      ${detailRow(
            'Nombre de projets',
            projects.length
        )}

      ${detailRow(
            'Nombre de tâches',
            tasks.length
        )}

    `;


        related += relatedSection(
            'Projets de la catégorie',
            'projects',
            projects
        );


        related += relatedSection(
            'Tâches de la catégorie',
            'tasks',
            tasks
        );

    }


    // ----------------------------------------
    // DETAILS D'UN GROUPE
    // ----------------------------------------

    if (kind === 'groups') {

        const categories =
            state.categories.filter(
                category =>
                    sameId(
                        category.groupId,
                        item.id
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


        const tasks =
            state.tasks.filter(
                task =>
                    projects.some(
                        project =>
                            sameId(
                                project.id,
                                task.projectId
                            )
                    )
            );


        relations = `

      ${detailRow(
            'Nombre de catégories',
            categories.length
        )}

      ${detailRow(
            'Nombre de projets',
            projects.length
        )}

      ${detailRow(
            'Nombre de tâches',
            tasks.length
        )}

    `;


        related += relatedSection(
            'Catégories du groupe',
            'categories',
            categories
        );


        related += relatedSection(
            'Projets du groupe',
            'projects',
            projects
        );


        related += relatedSection(
            'Tâches du groupe',
            'tasks',
            tasks
        );

    }


    // ----------------------------------------
    // AFFICHAGE FINAL DES DETAILS
    // ----------------------------------------

    return `


    <button
      class="btn btn-outline-secondary mb-4"
      id="back-details">

      ← Retour

    </button>


    <section class="card p-4">


      <div class="d-flex align-items-center gap-3 mb-4">


        <div class="item-glyph">

          ${info.icon}

        </div>


        <div>

          <small class="text-secondary">

            Détails ${esc(info.label.toLowerCase())}

          </small>


          <h2 class="h4 mb-0">

            ${esc(item.name)}

          </h2>

        </div>


      </div>


      ${detailRow('Identifiant', item.id)}


      ${detailRow('Nom', item.name)}


      <div class="py-3 border-bottom">

        <span class="text-secondary">

          Description

        </span>


        <p class="mt-2 mb-0">

          ${esc(
        item.description ||
        'Aucune description'
    )}

        </p>

      </div>


      ${relations}


      <div class="d-flex flex-wrap gap-2 mt-4">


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

          Supprimer

        </button>


      </div>


    </section>


    ${related}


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

            ? renderDetailsPage()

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

            <div class="error-box mb-3">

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
            class="btn btn-sm btn-outline-secondary"
            id="logout">

            Quitter

          </button>


        </div>


        ${display}


      </main>


    </div>


    <!-- NAVIGATION PRINCIPALE -->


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


    <!-- MODAL AJOUT / MODIFICATION -->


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


    bindShellEvents();

}


// ==========================================
// EVENEMENTS DE L'APPLICATION
// ==========================================

function bindShellEvents() {


    bindThemeButton();


    bindInstallButton();


    // Navigation

    document
        .querySelectorAll('[data-nav]')
        .forEach(button => {

            button.onclick = () => {

                state.detail = null;

                state.page =
                    button.dataset.nav;

                renderShell();

            };

        });


    // Ouvrir les details

    document
        .querySelectorAll('[data-detail]')
        .forEach(button => {

            button.onclick = () => {

                openDetails(
                    button.dataset.detail,
                    button.dataset.id
                );

            };

        });


    // Retour depuis les details

    document
        .querySelector('#back-details')
        ?.addEventListener(
            'click',
            closeDetails
        );


    // Filtre des taches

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


    // Filtre des projets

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


    // Filtre des categories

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


    // Ajouter

    document
        .querySelectorAll('[data-new]')
        .forEach(button => {

            button.onclick = () => {

                editItem(
                    button.dataset.new
                );

            };

        });


    // Modifier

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


    // Supprimer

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


    // Reessayer

    document
        .querySelector('#retry')
        ?.addEventListener(
            'click',
            loadData
        );


    // Deconnexion

    document.querySelector('#logout').onclick = () => {

        state.token = '';

        state.email = '';

        state.page = 'home';

        state.detail = null;

        state.selectedProject = '';

        state.selectedCategory = '';

        state.selectedGroup = '';


        localStorage.removeItem('pfm-token');

        localStorage.removeItem('pfm-email');


        authView();

    };

}


// ==========================================
// CHAMPS SIMPLES DES FORMULAIRES
// ==========================================

function fieldFor(field, value = '') {

    const labels = {

        name: 'Nom',

        description: 'Description'

    };


    if (field === 'description') {

        return `

      <div class="mb-3">

        <label
          class="form-label"
          for="field-description">

          Description

        </label>


        <textarea
          class="form-control"
          id="field-description"
          name="description"
          rows="3">${esc(value)}</textarea>

      </div>

    `;

    }


    return `

    <div class="mb-3">

      <label
        class="form-label"
        for="field-${field}">

        ${labels[field] || field} *

      </label>


      <input
        class="form-control"
        id="field-${field}"
        name="${field}"
        type="text"
        value="${esc(value)}"
        required>

    </div>

  `;

}


// ==========================================
// CREATION DES SELECTEURS AVEC LES NOMS
// ==========================================

function selectField(
    label,
    id,
    name,
    items,
    selected = '',
    required = false,
    placeholder = 'Sélectionner'
) {

    return `

    <div class="mb-3">

      <label
        class="form-label"
        for="${id}">

        ${esc(label)}

        ${required ? ' *' : ''}

      </label>


      <select

        class="form-select"

        id="${id}"

        ${name ? `name="${name}"` : ''}

        ${required ? 'required' : ''}>


        <option value="">

          ${esc(placeholder)}

        </option>


        ${items.map(item => `

          <option

            value="${esc(item.id)}"

            ${
        sameId(item.id, selected)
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


// ==========================================
// FORMULAIRE TACHES
// GROUPE → CATEGORIE → PROJET
// ==========================================

function taskProjectFields(existing) {

    const project =
        findItem(
            'projects',
            existing?.projectId
        );


    const category =
        project
            ? findItem(
                'categories',
                project.categoryId
            )
            : null;


    const groupId =
        category?.groupId ?? '';


    const categoryId =
        category?.id ?? '';


    const projectId =
        existing?.projectId ?? '';


    const categories =
        state.categories.filter(
            item =>
                !groupId ||
                sameId(
                    item.groupId,
                    groupId
                )
        );


    const projects =
        state.projects.filter(
            item =>
                !categoryId ||
                sameId(
                    item.categoryId,
                    categoryId
                )
        );


    return `


    ${selectField(

        'Groupe',

        'task-group',

        '',

        state.groups,

        groupId,

        false,

        'Tous les groupes'

    )}


    ${selectField(

        'Catégorie',

        'task-category',

        '',

        categories,

        categoryId,

        false,

        'Toutes les catégories'

    )}


    ${selectField(

        'Projet',

        'field-projectId',

        'projectId',

        projects,

        projectId,

        true,

        'Sélectionner un projet'

    )}


  `;

}


// ==========================================
// FORMULAIRE PROJETS
// GROUPE → CATEGORIE
// ==========================================

function projectCategoryFields(existing) {

    const category =
        findItem(
            'categories',
            existing?.categoryId
        );


    const groupId =
        category?.groupId ?? '';


    const categoryId =
        existing?.categoryId ?? '';


    const categories =
        state.categories.filter(
            item =>
                !groupId ||
                sameId(
                    item.groupId,
                    groupId
                )
        );


    return `


    ${selectField(

        'Groupe',

        'project-group',

        '',

        state.groups,

        groupId,

        false,

        'Tous les groupes'

    )}


    ${selectField(

        'Catégorie',

        'field-categoryId',

        'categoryId',

        categories,

        categoryId,

        true,

        'Sélectionner une catégorie'

    )}


  `;

}


// ==========================================
// FORMULAIRE CATEGORIES
// AFFICHAGE DES NOMS DES GROUPES
// ==========================================

function categoryGroupFields(existing) {

    return selectField(

        'Groupe',

        'field-groupId',

        'groupId',

        state.groups,

        existing?.groupId ?? '',

        true,

        'Sélectionner un groupe'

    );

}


// ==========================================
// ACTUALISER LES OPTIONS D'UN SELECT
// ==========================================

function updateSelect(
    element,
    items,
    placeholder,
    selected = ''
) {

    element.innerHTML = `


    <option value="">

      ${esc(placeholder)}

    </option>


    ${items.map(item => `

      <option

        value="${esc(item.id)}"

        ${
        sameId(item.id, selected)
            ? 'selected'
            : ''
    }>

        ${esc(item.name)}

      </option>

    `).join('')}


  `;

}


// ==========================================
// LOGIQUE DYNAMIQUE DU FORMULAIRE TACHES
// ==========================================

function bindTaskProjectFields() {

    const groupSelect =
        document.querySelector('#task-group');


    const categorySelect =
        document.querySelector('#task-category');


    const projectSelect =
        document.querySelector('#field-projectId');


    function refreshCategories() {

        const categories =
            state.categories.filter(
                category =>
                    !groupSelect.value ||
                    sameId(
                        category.groupId,
                        groupSelect.value
                    )
            );


        updateSelect(

            categorySelect,

            categories,

            'Toutes les catégories'

        );

    }


    function refreshProjects() {

        const projects =
            state.projects.filter(
                project => {

                    const category =
                        findItem(
                            'categories',
                            project.categoryId
                        );


                    const matchGroup =
                        !groupSelect.value ||
                        (
                            category &&
                            sameId(
                                category.groupId,
                                groupSelect.value
                            )
                        );


                    const matchCategory =
                        !categorySelect.value ||
                        sameId(
                            project.categoryId,
                            categorySelect.value
                        );


                    return matchGroup && matchCategory;

                }
            );


        updateSelect(

            projectSelect,

            projects,

            'Sélectionner un projet'

        );

    }


    groupSelect.addEventListener(
        'change',
        () => {

            refreshCategories();

            refreshProjects();

        }
    );


    categorySelect.addEventListener(
        'change',
        refreshProjects
    );

}


// ==========================================
// LOGIQUE DYNAMIQUE DU FORMULAIRE PROJETS
// ==========================================

function bindProjectCategoryFields() {

    const groupSelect =
        document.querySelector('#project-group');


    const categorySelect =
        document.querySelector('#field-categoryId');


    groupSelect.addEventListener(
        'change',
        () => {

            const categories =
                state.categories.filter(
                    category =>
                        !groupSelect.value ||
                        sameId(
                            category.groupId,
                            groupSelect.value
                        )
                );


            updateSelect(

                categorySelect,

                categories,

                'Sélectionner une catégorie'

            );

        }
    );

}


// ==========================================
// AJOUTER / MODIFIER UN ELEMENT
// ==========================================

async function editItem(kind, id = '') {

    const info = meta[kind];


    const existing = id

        ? findItem(kind, id)

        : null;


    document.querySelector('#modal-title').textContent =

        `${
            existing
                ? 'Modifier'
                : 'Ajouter'
        } ${info.label.toLowerCase()}`;


    const simpleFields =

        info.fields

            .filter(
                field =>
                    field !== 'id' &&
                    !field.endsWith('Id')
            )

            .map(
                field =>
                    fieldFor(
                        field,
                        existing?.[field] ?? ''
                    )
            )

            .join('');


    let relationFields = '';


    if (kind === 'tasks') {

        relationFields =
            taskProjectFields(existing);

    }


    if (kind === 'projects') {

        relationFields =
            projectCategoryFields(existing);

    }


    if (kind === 'categories') {

        relationFields =
            categoryGroupFields(existing);

    }


    document.querySelector('#modal-fields').innerHTML =

        simpleFields + relationFields;


    if (kind === 'tasks') {

        bindTaskProjectFields();

    }


    if (kind === 'projects') {

        bindProjectCategoryFields();

    }


    const modalElement =
        document.querySelector('#item-modal');


    const modal =
        bootstrap.Modal.getOrCreateInstance(
            modalElement
        );


    modal.show();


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

                        ? raw
                            ? Number(raw)
                            : null

                        : raw || null;

            }


            const button =
                event.currentTarget.querySelector(
                    'button[type="submit"]'
                );


            button.disabled = true;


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


                toast(error.message, true);


            } finally {


                button.disabled = false;


            }

        };

}


// ==========================================
// SUPPRIMER UN ELEMENT
// ==========================================

async function deleteItem(kind, id) {

    const item = findItem(kind, id);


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


        // Fermer les details uniquement
        // si l'element actuellement ouvert
        // a ete supprime.

        if (

            state.detail &&

            state.detail.kind === kind &&

            sameId(state.detail.id, id)

        ) {

            state.detail = null;

        }


        toast('Élément supprimé.');


        await loadData();


    } catch (error) {


        toast(error.message, true);


    }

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

                ? 'Dans Chrome, ouvrez le menu ⋮ puis choisissez Installer l’application.'

                : 'L’installation PWA nécessite HTTPS.'

        );


    };

}


// ==========================================
// SERVICE WORKER
// ==========================================

if ('serviceWorker' in navigator) {

    window.addEventListener(

        'load',

        () =>

            navigator.serviceWorker

                .register('/service-worker.js')

                .catch(() => {})

    );

}


// ==========================================
// EVENEMENT D'INSTALLATION PWA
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