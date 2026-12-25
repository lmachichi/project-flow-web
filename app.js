import './style.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

// ==========================================
// CONFIGURATION API
// ==========================================

const API_URL =
    'https://project-flow-api-qwgx.onrender.com/api/v1';

const app = document.querySelector('#app');

// ==========================================
// STATE
// ==========================================

const state = {
    token: localStorage.getItem('token') || '',
    email: localStorage.getItem('email') || '',

    page: 'home',

    selectedProject: '',
    selectedCategory: '',
    selectedGroup: '',

    projects: [],
    tasks: [],
    groups: [],
    categories: [],

    authMode: 'login',
    editing: null,
    loading: false,
    error: '',

    installPrompt: null,

    theme: localStorage.getItem('theme') || 'light'
};

// ==========================================
// CONFIGURATION DES ENTITÉS
// ==========================================

const meta = {
    tasks: {
        title: 'Tasks',
        singular: 'Task',
        endpoint: '/tasks',
        fields: [
            'name',
            'description',
            'projectId'
        ]
    },

    projects: {
        title: 'Projects',
        singular: 'Project',
        endpoint: '/projects',
        fields: [
            'name',
            'description',
            'categoryId'
        ]
    },

    categories: {
        title: 'Categories',
        singular: 'Category',
        endpoint: '/categories',
        fields: [
            'name',
            'description',
            'groupId'
        ]
    },

    groups: {
        title: 'Groups',
        singular: 'Group',
        endpoint: '/groups',
        fields: [
            'name',
            'description'
        ]
    }
};

// ==========================================
// FONCTIONS UTILITAIRES
// ==========================================

function esc(value = '') {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function sameId(a, b) {
    return String(a ?? '') === String(b ?? '');
}

function getId(item) {
    return item?.id ?? item?._id ?? '';
}

function getRelationId(item, field) {
    const value = item?.[field];

    if (value && typeof value === 'object') {
        return getId(value);
    }

    if (value !== undefined && value !== null) {
        return value;
    }

    const relationName =
        field.replace('Id', '');

    const relation = item?.[relationName];

    if (relation && typeof relation === 'object') {
        return getId(relation);
    }

    return relation ?? '';
}

function findById(items, id) {
    return items.find(item =>
        sameId(getId(item), id)
    );
}

function getName(items, id) {
    return findById(items, id)?.name || '—';
}

function normalizeList(data) {
    if (Array.isArray(data)) {
        return data;
    }

    if (Array.isArray(data?.content)) {
        return data.content;
    }

    if (Array.isArray(data?.data)) {
        return data.data;
    }

    if (Array.isArray(data?.data?.content)) {
        return data.data.content;
    }

    if (Array.isArray(data?.items)) {
        return data.items;
    }

    if (Array.isArray(data?.results)) {
        return data.results;
    }

    return [];
}

function showError(message) {
    state.error = message;
    render();
}

function applyTheme() {
    document.documentElement.setAttribute(
        'data-bs-theme',
        state.theme
    );
}

// ==========================================
// API
// ==========================================

async function request(
    endpoint,
    options = {}
) {
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };

    if (state.token) {
        headers.Authorization =
            `Bearer ${state.token}`;
    }

    const response = await fetch(
        `${API_URL}${endpoint}`,
        {
            ...options,
            headers
        }
    );

    let data = null;

    const contentType =
        response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
        data = await response.json();
    } else {
        const text = await response.text();

        if (text) {
            data = text;
        }
    }

    if (!response.ok) {
        const message =
            data?.message ||
            data?.error ||
            (typeof data === 'string' ? data : '') ||
            `Erreur HTTP ${response.status}`;

        throw new Error(message);
    }

    return data;
}

// ==========================================
// AUTHENTIFICATION
// ==========================================

async function login(email, password) {
    const data = await request(
        '/auth/login',
        {
            method: 'POST',
            body: JSON.stringify({
                email,
                password
            })
        }
    );

    const result = data?.data || data;

    const token =
        result?.token ||
        result?.accessToken ||
        result?.access_token;

    if (!token) {
        throw new Error(
            'Le serveur n’a pas retourné de token.'
        );
    }

    state.token = token;
    state.email = email;

    localStorage.setItem('token', token);
    localStorage.setItem('email', email);

    state.page = 'home';
    state.error = '';

    await loadData();
}

async function register(email, password) {
    await request(
        '/auth/register',
        {
            method: 'POST',
            body: JSON.stringify({
                email,
                password
            })
        }
    );

    await login(email, password);
}

function logout() {
    state.token = '';
    state.email = '';

    state.page = 'home';

    state.selectedProject = '';
    state.selectedCategory = '';
    state.selectedGroup = '';

    state.tasks = [];
    state.projects = [];
    state.categories = [];
    state.groups = [];

    state.editing = null;
    state.error = '';

    localStorage.removeItem('token');
    localStorage.removeItem('email');

    render();
}

// ==========================================
// CHARGEMENT DES DONNÉES
// ==========================================

async function loadData() {
    state.loading = true;
    state.error = '';

    render();

    try {
        const [
            tasks,
            projects,
            categories,
            groups
        ] = await Promise.all([
            request('/tasks?size=100'),
            request('/projects?size=100'),
            request('/categories?size=100'),
            request('/groups?size=100')
        ]);

        state.tasks = normalizeList(tasks);
        state.projects = normalizeList(projects);
        state.categories = normalizeList(categories);
        state.groups = normalizeList(groups);

    } catch (error) {
        state.error = error.message;
    } finally {
        state.loading = false;
        render();
    }
}

// ==========================================
// STATISTIQUES DE L'ACCUEIL
// ==========================================

function renderHomeStatistics() {
    return `
    <div class="container py-4">

      <h2 class="mb-4">
        <i class="bi bi-speedometer2"></i>
        Statistiques
      </h2>

      <div class="row g-3 mb-4">

        <div class="col-md-3">
          <div class="card shadow-sm">
            <div class="card-body">
              <h6>Tasks</h6>
              <h2>${state.tasks.length}</h2>
            </div>
          </div>
        </div>

        <div class="col-md-3">
          <div class="card shadow-sm">
            <div class="card-body">
              <h6>Projects</h6>
              <h2>${state.projects.length}</h2>
            </div>
          </div>
        </div>

        <div class="col-md-3">
          <div class="card shadow-sm">
            <div class="card-body">
              <h6>Categories</h6>
              <h2>${state.categories.length}</h2>
            </div>
          </div>
        </div>

        <div class="col-md-3">
          <div class="card shadow-sm">
            <div class="card-body">
              <h6>Groups</h6>
              <h2>${state.groups.length}</h2>
            </div>
          </div>
        </div>

      </div>

      ${renderStatisticsByGroup()}

      ${renderStatisticsByCategory()}

      ${renderStatisticsByProject()}

    </div>
  `;
}

// ==========================================
// STATISTIQUES PAR GROUPE
// ==========================================

function renderStatisticsByGroup() {
    return `
    <div class="card shadow-sm mb-4">

      <div class="card-header">
        <strong>Nombre des Tasks par Group</strong>
      </div>

      <div class="card-body">

        ${
        state.groups.length
            ? state.groups.map(group => {

                const categories =
                    state.categories.filter(category =>
                        sameId(
                            getRelationId(category, 'groupId'),
                            getId(group)
                        )
                    );

                const projects =
                    state.projects.filter(project =>
                        categories.some(category =>
                            sameId(
                                getRelationId(project, 'categoryId'),
                                getId(category)
                            )
                        )
                    );

                const tasks =
                    state.tasks.filter(task =>
                        projects.some(project =>
                            sameId(
                                getRelationId(task, 'projectId'),
                                getId(project)
                            )
                        )
                    );

                return `
                  <div class="d-flex justify-content-between
                              border-bottom py-2">

                    <span>${esc(group.name)}</span>

                    <span class="badge bg-primary">
                      ${tasks.length}
                    </span>

                  </div>
                `;
            }).join('')
            : '<p class="text-muted">Aucun groupe.</p>'
    }

      </div>

    </div>
  `;
}

// ==========================================
// STATISTIQUES PAR CATÉGORIE
// ==========================================

function renderStatisticsByCategory() {
    return `
    <div class="card shadow-sm mb-4">

      <div class="card-header">
        <strong>Nombre des Tasks par Category</strong>
      </div>

      <div class="card-body">

        ${
        state.categories.length
            ? state.categories.map(category => {

                const projects =
                    state.projects.filter(project =>
                        sameId(
                            getRelationId(project, 'categoryId'),
                            getId(category)
                        )
                    );

                const tasks =
                    state.tasks.filter(task =>
                        projects.some(project =>
                            sameId(
                                getRelationId(task, 'projectId'),
                                getId(project)
                            )
                        )
                    );

                return `
                  <div class="d-flex justify-content-between
                              border-bottom py-2">

                    <span>${esc(category.name)}</span>

                    <span class="badge bg-success">
                      ${tasks.length}
                    </span>

                  </div>
                `;
            }).join('')
            : '<p class="text-muted">Aucune catégorie.</p>'
    }

      </div>

    </div>
  `;
}

// ==========================================
// STATISTIQUES PAR PROJET
// ==========================================

function renderStatisticsByProject() {
    return `
    <div class="card shadow-sm mb-4">

      <div class="card-header">
        <strong>Nombre des Tasks par Project</strong>
      </div>

      <div class="card-body">

        ${
        state.projects.length
            ? state.projects.map(project => {

                const tasks =
                    state.tasks.filter(task =>
                        sameId(
                            getRelationId(task, 'projectId'),
                            getId(project)
                        )
                    );

                return `
                  <div class="d-flex justify-content-between
                              border-bottom py-2">

                    <span>${esc(project.name)}</span>

                    <span class="badge bg-info text-dark">
                      ${tasks.length}
                    </span>

                  </div>
                `;
            }).join('')
            : '<p class="text-muted">Aucun projet.</p>'
    }

      </div>

    </div>
  `;
}

// ==========================================
// PAGE TASKS
// FILTRE PAR PROJECT
// ==========================================

function renderTasksPage() {
    const filteredTasks =
        state.selectedProject === ''
            ? state.tasks
            : state.tasks.filter(task =>
                sameId(
                    getRelationId(task, 'projectId'),
                    state.selectedProject
                )
            );

    return `
    <div class="container py-4">

      <div class="card shadow-sm mb-4">

        <div class="card-body">

          <label
            for="projectFilter"
            class="form-label fw-bold"
          >
            Filtrer les Tasks par Project
          </label>

          <select
            id="projectFilter"
            class="form-select"
          >

            <option value="">
              Tous les projets
            </option>

            ${state.projects.map(project => `
              <option
                value="${esc(getId(project))}"
                ${
        sameId(
            state.selectedProject,
            getId(project)
        )
            ? 'selected'
            : ''
    }
              >
                ${esc(project.name)}
              </option>
            `).join('')}

          </select>

          <div class="d-flex justify-content-between
                      align-items-center mt-3">

            <span class="text-muted">
              ${filteredTasks.length}
              Task(s) affichée(s)
            </span>

            <button
              id="resetProjectFilter"
              class="btn btn-outline-secondary btn-sm"
              type="button"
            >
              Réinitialiser
            </button>

          </div>

        </div>

      </div>

      ${
        filteredTasks.length === 0
            ? `
            <div class="alert alert-info">
              Aucune Task trouvée pour ce projet.
            </div>
          `
            : ''
    }

      ${listSection(
        'tasks',
        filteredTasks,
        filteredTasks.length
    )}

    </div>
  `;
}

// ==========================================
// PAGE PROJECTS
// FILTRE PAR CATEGORY
// ==========================================

function renderProjectsPage() {
    const filteredProjects =
        state.selectedCategory === ''
            ? state.projects
            : state.projects.filter(project =>
                sameId(
                    getRelationId(project, 'categoryId'),
                    state.selectedCategory
                )
            );

    return `
    <div class="container py-4">

      <div class="card shadow-sm mb-4">

        <div class="card-body">

          <label
            for="categoryFilter"
            class="form-label fw-bold"
          >
            Filtrer les Projects par Category
          </label>

          <select
            id="categoryFilter"
            class="form-select"
          >

            <option value="">
              Toutes les catégories
            </option>

            ${state.categories.map(category => `
              <option
                value="${esc(getId(category))}"
                ${
        sameId(
            state.selectedCategory,
            getId(category)
        )
            ? 'selected'
            : ''
    }
              >
                ${esc(category.name)}
              </option>
            `).join('')}

          </select>

          <div class="d-flex justify-content-between
                      align-items-center mt-3">

            <span class="text-muted">
              ${filteredProjects.length}
              Project(s) affiché(s)
            </span>

            <button
              id="resetCategoryFilter"
              class="btn btn-outline-secondary btn-sm"
              type="button"
            >
              Réinitialiser
            </button>

          </div>

        </div>

      </div>

      ${
        filteredProjects.length === 0
            ? `
            <div class="alert alert-info">
              Aucun Project trouvé pour cette catégorie.
            </div>
          `
            : ''
    }

      ${listSection(
        'projects',
        filteredProjects,
        filteredProjects.length
    )}

    </div>
  `;
}

// ==========================================
// PAGE CATEGORIES
// NOUVEAU FILTRE PAR GROUP
// ==========================================

function renderCategoriesPage() {

    const filteredCategories =
        state.selectedGroup === ''
            ? state.categories
            : state.categories.filter(category =>
                sameId(
                    getRelationId(category, 'groupId'),
                    state.selectedGroup
                )
            );

    return `
    <div class="container py-4">

      <div class="card shadow-sm mb-4">

        <div class="card-body">

          <label
            for="groupFilter"
            class="form-label fw-bold"
          >
            Filtrer les Categories par Group
          </label>

          <select
            id="groupFilter"
            class="form-select"
          >

            <option value="">
              Tous les groupes
            </option>

            ${state.groups.map(group => `
              <option
                value="${esc(getId(group))}"
                ${
        sameId(
            state.selectedGroup,
            getId(group)
        )
            ? 'selected'
            : ''
    }
              >
                ${esc(group.name)}
              </option>
            `).join('')}

          </select>

          <div class="d-flex justify-content-between
                      align-items-center mt-3">

            <span class="text-muted">
              ${filteredCategories.length}
              Category(s) affichée(s)
            </span>

            <button
              id="resetGroupFilter"
              class="btn btn-outline-secondary btn-sm"
              type="button"
            >
              Réinitialiser
            </button>

          </div>

        </div>

      </div>

      ${
        filteredCategories.length === 0
            ? `
            <div class="alert alert-info">
              Aucune Category trouvée pour ce groupe.
            </div>
          `
            : ''
    }

      ${listSection(
        'categories',
        filteredCategories,
        filteredCategories.length
    )}

    </div>
  `;
}

// ==========================================
// CHAMPS DES FORMULAIRES
// ==========================================

function fieldFor(
    type,
    field,
    item = {}
) {

    const value =
        item[field] ??
        getRelationId(item, field) ??
        '';

    if (field === 'name') {
        return `
      <div class="mb-3">

        <label class="form-label">
          Nom
        </label>

        <input
          type="text"
          name="name"
          class="form-control"
          value="${esc(value)}"
          required
        >

      </div>
    `;
    }

    if (field === 'description') {
        return `
      <div class="mb-3">

        <label class="form-label">
          Description
        </label>

        <textarea
          name="description"
          class="form-control"
          rows="3"
        >${esc(value)}</textarea>

      </div>
    `;
    }

    if (field === 'groupId') {
        return `
      <div class="mb-3">

        <label class="form-label">
          Group
        </label>

        <select
          name="groupId"
          class="form-select"
          required
        >

          <option value="">
            Choisir un groupe
          </option>

          ${state.groups.map(group => `
            <option
              value="${esc(getId(group))}"
              ${
            sameId(value, getId(group))
                ? 'selected'
                : ''
        }
            >
              ${esc(group.name)}
            </option>
          `).join('')}

        </select>

      </div>
    `;
    }

    if (field === 'categoryId') {
        return `
      <div class="mb-3">

        <label class="form-label">
          Category
        </label>

        <select
          name="categoryId"
          class="form-select"
          required
        >

          <option value="">
            Choisir une catégorie
          </option>

          ${state.categories.map(category => `
            <option
              value="${esc(getId(category))}"
              ${
            sameId(value, getId(category))
                ? 'selected'
                : ''
        }
            >
              ${esc(category.name)}
            </option>
          `).join('')}

        </select>

      </div>
    `;
    }

    if (field === 'projectId') {
        return `
      <div class="mb-3">

        <label class="form-label">
          Project
        </label>

        <select
          name="projectId"
          class="form-select"
          required
        >

          <option value="">
            Choisir un projet
          </option>

          ${state.projects.map(project => `
            <option
              value="${esc(getId(project))}"
              ${
            sameId(value, getId(project))
                ? 'selected'
                : ''
        }
            >
              ${esc(project.name)}
            </option>
          `).join('')}

        </select>

      </div>
    `;
    }

    return '';
}

// ==========================================
// RELATIONS GROUP → CATEGORY → PROJECT
// DANS LE FORMULAIRE DES TASKS
// ==========================================

function taskProjectFields(item = {}) {

    const projectId =
        getRelationId(item, 'projectId');

    const project =
        findById(state.projects, projectId);

    const categoryId =
        getRelationId(project, 'categoryId');

    const category =
        findById(state.categories, categoryId);

    const groupId =
        getRelationId(category, 'groupId');

    const filteredCategories =
        groupId === ''
            ? state.categories
            : state.categories.filter(category =>
                sameId(
                    getRelationId(category, 'groupId'),
                    groupId
                )
            );

    const filteredProjects =
        categoryId === ''
            ? state.projects
            : state.projects.filter(project =>
                sameId(
                    getRelationId(project, 'categoryId'),
                    categoryId
                )
            );

    return `

    <div class="mb-3">

      <label class="form-label">
        Group
      </label>

      <select
        id="taskGroup"
        class="form-select"
      >

        <option value="">
          Choisir un groupe
        </option>

        ${state.groups.map(group => `
          <option
            value="${esc(getId(group))}"
            ${
        sameId(groupId, getId(group))
            ? 'selected'
            : ''
    }
          >
            ${esc(group.name)}
          </option>
        `).join('')}

      </select>

    </div>

    <div class="mb-3">

      <label class="form-label">
        Category
      </label>

      <select
        id="taskCategory"
        class="form-select"
      >

        <option value="">
          Choisir une catégorie
        </option>

        ${filteredCategories.map(category => `
          <option
            value="${esc(getId(category))}"
            ${
        sameId(
            categoryId,
            getId(category)
        )
            ? 'selected'
            : ''
    }
          >
            ${esc(category.name)}
          </option>
        `).join('')}

      </select>

    </div>

    <div class="mb-3">

      <label class="form-label">
        Project
      </label>

      <select
        id="taskProject"
        name="projectId"
        class="form-select"
        required
      >

        <option value="">
          Choisir un projet
        </option>

        ${filteredProjects.map(project => `
          <option
            value="${esc(getId(project))}"
            ${
        sameId(
            projectId,
            getId(project)
        )
            ? 'selected'
            : ''
    }
          >
            ${esc(project.name)}
          </option>
        `).join('')}

      </select>

    </div>

  `;
}

// ==========================================
// AFFICHAGE DES RELATIONS
// ==========================================

function relationLabel(type, item) {

    if (type === 'tasks') {
        return `
      <span class="badge bg-primary">
        Project :
        ${esc(
            getName(
                state.projects,
                getRelationId(item, 'projectId')
            )
        )}
      </span>
    `;
    }

    if (type === 'projects') {
        return `
      <span class="badge bg-success">
        Category :
        ${esc(
            getName(
                state.categories,
                getRelationId(item, 'categoryId')
            )
        )}
      </span>
    `;
    }

    if (type === 'categories') {
        return `
      <span class="badge bg-info text-dark">
        Group :
        ${esc(
            getName(
                state.groups,
                getRelationId(item, 'groupId')
            )
        )}
      </span>
    `;
    }

    return '';
}

// ==========================================
// LISTE GÉNÉRIQUE
// ==========================================

function listSection(
    type,
    items,
    total = items.length
) {

    const config = meta[type];

    return `
    <div class="card shadow-sm">

      <div class="card-header
                  d-flex justify-content-between
                  align-items-center">

        <div>
          <h4 class="mb-0">
            ${config.title}
          </h4>

          <small class="text-muted">
            Total : ${total}
          </small>
        </div>

        <button
          class="btn btn-primary"
          data-add="${type}"
          type="button"
        >
          + Ajouter
        </button>

      </div>

      <div class="card-body">

        <div class="row g-3">

          ${
        items.length
            ? items.map(item => `
                  <div class="col-md-6 col-lg-4">

                    <div class="card h-100">

                      <div class="card-body">

                        <h5 class="card-title">
                          ${esc(item.name)}
                        </h5>

                        <p class="card-text text-muted">
                          ${esc(
                item.description ||
                'Aucune description'
            )}
                        </p>

                        <div class="mb-3">
                          ${relationLabel(type, item)}
                        </div>

                        <div class="d-flex gap-2">

                          <button
                            class="btn btn-warning btn-sm"
                            data-edit="${type}"
                            data-id="${esc(getId(item))}"
                            type="button"
                          >
                            Modifier
                          </button>

                          <button
                            class="btn btn-danger btn-sm"
                            data-delete="${type}"
                            data-id="${esc(getId(item))}"
                            type="button"
                          >
                            Supprimer
                          </button>

                        </div>

                      </div>

                    </div>

                  </div>
                `).join('')
            : `
                <div class="col-12">
                  <p class="text-muted mb-0">
                    Aucun élément à afficher.
                  </p>
                </div>
              `
    }

        </div>

      </div>

    </div>
  `;
}

// ==========================================
// FORMULAIRE AJOUT / MODIFICATION
// ==========================================

function renderEditor() {

    if (!state.editing) {
        return '';
    }

    const {
        type,
        item
    } = state.editing;

    const config = meta[type];

    const isEdit = Boolean(item);

    const fields =
        type === 'tasks'
            ? `
        ${fieldFor(type, 'name', item || {})}

        ${fieldFor(
                type,
                'description',
                item || {}
            )}

        ${taskProjectFields(item || {})}
      `
            : config.fields.map(field =>
                fieldFor(
                    type,
                    field,
                    item || {}
                )
            ).join('');

    return `
    <div class="card shadow-sm mb-4
                border-primary">

      <div class="card-header
                  bg-primary text-white">

        <h5 class="mb-0">

          ${
        isEdit
            ? `Modifier ${config.singular}`
            : `Ajouter ${config.singular}`
    }

        </h5>

      </div>

      <div class="card-body">

        <form id="entityForm">

          ${fields}

          <div class="d-flex gap-2">

            <button
              type="submit"
              class="btn btn-success"
            >
              ${
        isEdit
            ? 'Enregistrer'
            : 'Ajouter'
    }
            </button>

            <button
              type="button"
              id="cancelEditor"
              class="btn btn-secondary"
            >
              Annuler
            </button>

          </div>

        </form>

      </div>

    </div>
  `;
}

// ==========================================
// CRUD
// ==========================================

function openEditor(type, id = null) {

    let item = null;

    if (id !== null) {
        item = findById(
            state[type],
            id
        );

        if (!item) {
            showError('Élément introuvable.');
            return;
        }
    }

    state.editing = {
        type,
        item
    };

    state.error = '';

    render();
}

async function saveEntity(event) {

    event.preventDefault();

    if (!state.editing) {
        return;
    }

    const {
        type,
        item
    } = state.editing;

    const formData =
        new FormData(event.target);

    const payload = {};

    for (const field of meta[type].fields) {

        const value = formData.get(field);

        if (value === null) {
            continue;
        }

        if (field.endsWith('Id')) {

            const id = String(value).trim();

            payload[field] =
                /^\d+$/.test(id)
                    ? Number(id)
                    : id;

        } else {
            payload[field] =
                String(value).trim();
        }
    }

    const button =
        event.target.querySelector(
            '[type="submit"]'
        );

    if (button) {
        button.disabled = true;
    }

    try {

        if (item) {

            await request(
                `${meta[type].endpoint}/${getId(item)}`,
                {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                }
            );

        } else {

            await request(
                meta[type].endpoint,
                {
                    method: 'POST',
                    body: JSON.stringify(payload)
                }
            );

        }

        state.editing = null;

        await loadData();

    } catch (error) {

        if (button) {
            button.disabled = false;
        }

        let alert =
            document.querySelector('#editorError');

        if (!alert) {

            alert =
                document.createElement('div');

            alert.id = 'editorError';

            alert.className =
                'alert alert-danger';

            event.target.prepend(alert);
        }

        alert.textContent =
            error.message;
    }
}

async function deleteEntity(
    type,
    id
) {

    const confirmed =
        window.confirm(
            'Voulez-vous vraiment supprimer cet élément ?'
        );

    if (!confirmed) {
        return;
    }

    try {

        await request(
            `${meta[type].endpoint}/${id}`,
            {
                method: 'DELETE'
            }
        );

        state.editing = null;

        await loadData();

    } catch (error) {

        showError(error.message);

    }
}

// ==========================================
// AUTHENTIFICATION : INTERFACE
// ==========================================

function renderAuth() {

    const isLogin =
        state.authMode === 'login';

    return `
    <div class="container">

      <div class="row justify-content-center
                  align-items-center min-vh-100">

        <div class="col-md-6 col-lg-4">

          <div class="card shadow">

            <div class="card-body p-4">

              <h2 class="text-center mb-4">
                Project Flow
              </h2>

              <h4 class="text-center mb-4">

                ${
        isLogin
            ? 'Connexion'
            : 'Inscription'
    }

              </h4>

              ${
        state.error
            ? `
                    <div class="alert alert-danger">
                      ${esc(state.error)}
                    </div>
                  `
            : ''
    }

              <form id="authForm">

                <div class="mb-3">

                  <label class="form-label">
                    Email
                  </label>

                  <input
                    type="email"
                    name="email"
                    class="form-control"
                    required
                  >

                </div>

                <div class="mb-3">

                  <label class="form-label">
                    Mot de passe
                  </label>

                  <input
                    type="password"
                    name="password"
                    class="form-control"
                    required
                  >

                </div>

                <button
                  type="submit"
                  class="btn btn-primary w-100"
                >

                  ${
        isLogin
            ? 'Se connecter'
            : "S'inscrire"
    }

                </button>

              </form>

              <hr>

              <button
                id="switchAuth"
                type="button"
                class="btn btn-link w-100"
              >

                ${
        isLogin
            ? 'Créer un compte'
            : 'Déjà inscrit ? Se connecter'
    }

              </button>

            </div>

          </div>

        </div>

      </div>

    </div>
  `;
}

// ==========================================
// NAVIGATION
// GROUP N'EST PAS DANS LE MENU
// ==========================================

function renderNavigation() {

    const pages = [
        {
            id: 'home',
            label: 'Accueil'
        },
        {
            id: 'tasks',
            label: 'Tasks'
        },
        {
            id: 'projects',
            label: 'Projects'
        },
        {
            id: 'categories',
            label: 'Categories'
        }
    ];

    return `
    <nav class="navbar navbar-expand-lg
                bg-body-tertiary border-bottom">

      <div class="container">

        <a
          href="#home"
          class="navbar-brand fw-bold"
          data-page="home"
        >
          Project Flow
        </a>

        <button
          class="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarContent"
          aria-controls="navbarContent"
          aria-expanded="false"
          aria-label="Navigation"
        >
          <span class="navbar-toggler-icon"></span>
        </button>

        <div
          class="collapse navbar-collapse"
          id="navbarContent"
        >

          <ul class="navbar-nav me-auto mb-2 mb-lg-0">

            ${pages.map(page => `
              <li class="nav-item">

                <a
                  href="#${page.id}"
                  data-page="${page.id}"
                  class="nav-link ${
        state.page === page.id
            ? 'active fw-bold'
            : ''
    }"
                >
                  ${page.label}
                </a>

              </li>
            `).join('')}

          </ul>

          <div class="d-flex flex-wrap
                      align-items-center gap-2">

            <small class="text-muted">
              ${esc(state.email)}
            </small>

            <button
              id="refreshButton"
              class="btn btn-outline-primary btn-sm"
              type="button"
            >
              Actualiser
            </button>

            <button
              id="themeButton"
              class="btn btn-outline-secondary btn-sm"
              type="button"
            >

              ${
        state.theme === 'dark'
            ? 'Mode clair'
            : 'Mode sombre'
    }

            </button>

            ${
        state.installPrompt
            ? `
                  <button
                    id="installButton"
                    class="btn btn-success btn-sm"
                    type="button"
                  >
                    Installer
                  </button>
                `
            : ''
    }

            <button
              id="logoutButton"
              class="btn btn-danger btn-sm"
              type="button"
            >
              Déconnexion
            </button>

          </div>

        </div>

      </div>

    </nav>
  `;
}

// ==========================================
// RENDU PRINCIPAL
// ==========================================

function renderShell() {

    let content = '';

    if (state.page === 'home') {

        content =
            renderHomeStatistics();

    } else if (state.page === 'tasks') {

        content =
            renderTasksPage();

    } else if (state.page === 'projects') {

        content =
            renderProjectsPage();

    } else if (state.page === 'categories') {

        content =
            renderCategoriesPage();

    } else {

        state.page = 'home';

        content =
            renderHomeStatistics();

    }

    return `
    ${renderNavigation()}

    <main>

      ${
        state.error
            ? `
            <div class="container mt-3">

              <div class="alert alert-danger
                          d-flex justify-content-between">

                <span>${esc(state.error)}</span>

                <button
                  id="closeError"
                  class="btn-close"
                  type="button"
                  aria-label="Fermer"
                ></button>

              </div>

            </div>
          `
            : ''
    }

      ${
        state.loading
            ? `
            <div class="container py-5 text-center">

              <div
                class="spinner-border text-primary"
                role="status"
              ></div>

              <p class="mt-3">
                Chargement des données...
              </p>

            </div>
          `
            : `
            ${
                state.editing
                    ? `
                  <div class="container pt-4">
                    ${renderEditor()}
                  </div>
                `
                    : ''
            }

            ${content}
          `
    }

    </main>
  `;
}

function render() {

    if (!app) {
        return;
    }

    applyTheme();

    if (!state.token) {

        app.innerHTML =
            renderAuth();

    } else {

        app.innerHTML =
            renderShell();

    }

    bindEvents();
}

// ==========================================
// ÉVÉNEMENTS DES FORMULAIRES TASKS
// ==========================================

function bindTaskRelations() {

    const groupSelect =
        document.querySelector('#taskGroup');

    const categorySelect =
        document.querySelector('#taskCategory');

    const projectSelect =
        document.querySelector('#taskProject');

    if (
        !groupSelect ||
        !categorySelect ||
        !projectSelect
    ) {
        return;
    }

    groupSelect.addEventListener(
        'change',
        event => {

            const groupId =
                event.target.value;

            const categories =
                groupId === ''
                    ? state.categories
                    : state.categories.filter(category =>
                        sameId(
                            getRelationId(
                                category,
                                'groupId'
                            ),
                            groupId
                        )
                    );

            categorySelect.innerHTML = `
        <option value="">
          Choisir une catégorie
        </option>

        ${categories.map(category => `
          <option value="${esc(getId(category))}">
            ${esc(category.name)}
          </option>
        `).join('')}
      `;

            projectSelect.innerHTML = `
        <option value="">
          Choisir un projet
        </option>
      `;
        }
    );

    categorySelect.addEventListener(
        'change',
        event => {

            const categoryId =
                event.target.value;

            const projects =
                categoryId === ''
                    ? state.projects
                    : state.projects.filter(project =>
                        sameId(
                            getRelationId(
                                project,
                                'categoryId'
                            ),
                            categoryId
                        )
                    );

            projectSelect.innerHTML = `
        <option value="">
          Choisir un projet
        </option>

        ${projects.map(project => `
          <option value="${esc(getId(project))}">
            ${esc(project.name)}
          </option>
        `).join('')}
      `;
        }
    );
}

// ==========================================
// ÉVÉNEMENTS DES FILTRES
// ==========================================

function bindFilters() {

    // FILTRE DES TASKS PAR PROJECT

    const projectFilter =
        document.querySelector('#projectFilter');

    if (projectFilter) {

        projectFilter.addEventListener(
            'change',
            event => {

                state.selectedProject =
                    event.target.value;

                render();

            }
        );
    }

    const resetProjectFilter =
        document.querySelector(
            '#resetProjectFilter'
        );

    if (resetProjectFilter) {

        resetProjectFilter.addEventListener(
            'click',
            () => {

                state.selectedProject = '';

                render();

            }
        );
    }

    // FILTRE DES PROJECTS PAR CATEGORY

    const categoryFilter =
        document.querySelector('#categoryFilter');

    if (categoryFilter) {

        categoryFilter.addEventListener(
            'change',
            event => {

                state.selectedCategory =
                    event.target.value;

                render();

            }
        );
    }

    const resetCategoryFilter =
        document.querySelector(
            '#resetCategoryFilter'
        );

    if (resetCategoryFilter) {

        resetCategoryFilter.addEventListener(
            'click',
            () => {

                state.selectedCategory = '';

                render();

            }
        );
    }

    // NOUVEAU :
    // FILTRE DES CATEGORIES PAR GROUP

    const groupFilter =
        document.querySelector('#groupFilter');

    if (groupFilter) {

        groupFilter.addEventListener(
            'change',
            event => {

                state.selectedGroup =
                    event.target.value;

                render();

            }
        );
    }

    const resetGroupFilter =
        document.querySelector(
            '#resetGroupFilter'
        );

    if (resetGroupFilter) {

        resetGroupFilter.addEventListener(
            'click',
            () => {

                state.selectedGroup = '';

                render();

            }
        );
    }
}

// ==========================================
// ÉVÉNEMENTS GÉNÉRAUX
// ==========================================

function bindEvents() {

    // AUTHENTIFICATION

    const authForm =
        document.querySelector('#authForm');

    if (authForm) {

        authForm.addEventListener(
            'submit',
            async event => {

                event.preventDefault();

                const formData =
                    new FormData(authForm);

                const email =
                    String(formData.get('email')).trim();

                const password =
                    String(formData.get('password'));

                const button =
                    authForm.querySelector(
                        '[type="submit"]'
                    );

                button.disabled = true;

                try {

                    if (state.authMode === 'login') {

                        await login(email, password);

                    } else {

                        await register(email, password);

                    }

                } catch (error) {

                    state.error = error.message;

                    render();

                }
            }
        );
    }

    const switchAuth =
        document.querySelector('#switchAuth');

    if (switchAuth) {

        switchAuth.addEventListener(
            'click',
            () => {

                state.authMode =
                    state.authMode === 'login'
                        ? 'register'
                        : 'login';

                state.error = '';

                render();

            }
        );
    }

    // NAVIGATION

    document
        .querySelectorAll('[data-page]')
        .forEach(link => {

            link.addEventListener(
                'click',
                event => {

                    event.preventDefault();

                    state.page =
                        link.dataset.page;

                    state.editing = null;
                    state.error = '';

                    render();

                }
            );
        });

    // AJOUT

    document
        .querySelectorAll('[data-add]')
        .forEach(button => {

            button.addEventListener(
                'click',
                () => {

                    openEditor(
                        button.dataset.add
                    );

                }
            );
        });

    // MODIFICATION

    document
        .querySelectorAll('[data-edit]')
        .forEach(button => {

            button.addEventListener(
                'click',
                () => {

                    openEditor(
                        button.dataset.edit,
                        button.dataset.id
                    );

                }
            );
        });

    // SUPPRESSION

    document
        .querySelectorAll('[data-delete]')
        .forEach(button => {

            button.addEventListener(
                'click',
                () => {

                    deleteEntity(
                        button.dataset.delete,
                        button.dataset.id
                    );

                }
            );
        });

    // FORMULAIRE CRUD

    const entityForm =
        document.querySelector('#entityForm');

    if (entityForm) {

        entityForm.addEventListener(
            'submit',
            saveEntity
        );
    }

    // ANNULATION

    const cancelEditor =
        document.querySelector('#cancelEditor');

    if (cancelEditor) {

        cancelEditor.addEventListener(
            'click',
            () => {

                state.editing = null;
                state.error = '';

                render();

            }
        );
    }

    // DÉCONNEXION

    const logoutButton =
        document.querySelector('#logoutButton');

    if (logoutButton) {

        logoutButton.addEventListener(
            'click',
            logout
        );
    }

    // ACTUALISATION

    const refreshButton =
        document.querySelector('#refreshButton');

    if (refreshButton) {

        refreshButton.addEventListener(
            'click',
            loadData
        );
    }

    // FERMER LE MESSAGE D'ERREUR

    const closeError =
        document.querySelector('#closeError');

    if (closeError) {

        closeError.addEventListener(
            'click',
            () => {

                state.error = '';

                render();

            }
        );
    }

    // THÈME CLAIR / SOMBRE

    const themeButton =
        document.querySelector('#themeButton');

    if (themeButton) {

        themeButton.addEventListener(
            'click',
            () => {

                state.theme =
                    state.theme === 'dark'
                        ? 'light'
                        : 'dark';

                localStorage.setItem(
                    'theme',
                    state.theme
                );

                render();

            }
        );
    }

    // INSTALLATION PWA

    const installButton =
        document.querySelector('#installButton');

    if (installButton) {

        installButton.addEventListener(
            'click',
            async () => {

                if (!state.installPrompt) {
                    return;
                }

                await state.installPrompt.prompt();

                await state.installPrompt.userChoice;

                state.installPrompt = null;

                render();

            }
        );
    }

    // FILTRES ET RELATIONS

    bindFilters();

    bindTaskRelations();
}

// ==========================================
// PWA
// ==========================================

window.addEventListener(
    'beforeinstallprompt',
    event => {

        event.preventDefault();

        state.installPrompt = event;

        render();

    }
);

window.addEventListener(
    'appinstalled',
    () => {

        state.installPrompt = null;

        render();

    }
);

if ('serviceWorker' in navigator) {

    window.addEventListener(
        'load',
        () => {

            navigator.serviceWorker
                .register('/sw.js')
                .catch(error => {

                    console.warn(
                        'Service Worker :',
                        error
                    );

                });

        }
    );
}

// ==========================================
// DÉMARRAGE DE L'APPLICATION
// ==========================================

applyTheme();

render();

if (state.token) {

    loadData();

}