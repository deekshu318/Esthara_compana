const API_BASE = '/api/v1';

/**
 * Core Request Wrapper with Retry & Connection Banner
 */
async function request(method, path, body = null, params = {}, retries = 3, backoff = 1000) {
    const fullPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${API_BASE}${fullPath}`, window.location.origin);
    
    Object.keys(params).forEach(key => {
        if (params[key] !== undefined && params[key] !== null) {
            url.searchParams.append(key, params[key]);
        }
    });

    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };

    const token = localStorage.getItem('token');
    if (token) options.headers['Authorization'] = `Bearer ${token}`;
    if (body && !(body instanceof FormData)) options.body = JSON.stringify(body);
    if (body instanceof FormData) {
        delete options.headers['Content-Type'];
        options.body = body;
    }

    try {
        const response = await fetch(url.toString(), options);
        hideConnectionBanner();

        if (response.status === 401) {
            auth.logout();
            return;
        }

        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Something went wrong');

        return result.data;
    } catch (error) {
        if (retries > 0 && (error.name === 'TypeError' || error.message.includes('fetch'))) {
            showConnectionBanner();
            await new Promise(resolve => setTimeout(resolve, backoff));
            return request(method, path, body, params, retries - 1, backoff * 2);
        }
        
        console.error(`API Error [${method} ${path}]:`, error);
        showToast(error.message, 'error');
        throw error;
    }
}

// Connection Banner
function showConnectionBanner() {
    let banner = document.getElementById('connection-banner');
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'connection-banner';
        banner.style = 'position: fixed; top: 0; left: 0; width: 100%; background: var(--danger); color: white; text-align: center; padding: 8px; z-index: 9999; font-weight: 600;';
        banner.textContent = '⚠️ Connection lost. Retrying...';
        document.body.prepend(banner);
    }
}

function hideConnectionBanner() {
    const banner = document.getElementById('connection-banner');
    if (banner) banner.remove();
}

// Debounce Helper
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Global API
const api = {
    get: (path, params) => request('GET', path, null, params),
    post: (path, body) => request('POST', path, body),
    put: (path, body) => request('PUT', path, body),
    patch: (path, body) => request('PATCH', path, body),
    del: (path) => request('DELETE', path),
    
    // Auth Specialized
    login: (email, password) => request('POST', '/auth/login/json', { email, password }),
    register: (email, password, name) => request('POST', '/auth/register', { email, password, name }),
    getMe: () => request('GET', '/auth/me')
};

/**
 * Toast Notification System
 */
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container') || createToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span class="toast-message">${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
    return container;
}

/**
 * Modal Helpers
 */
function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'flex';
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'none';
}

/**
 * Format Helpers
 */
function formatDate(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function statusLabel(status) {
    const labels = { todo: 'To Do', in_progress: 'In Progress', done: 'Done', active: 'Active', archived: 'Archived' };
    return labels[status] || status;
}

/**
 * Auth Helpers
 */
const auth = {
    getToken: () => localStorage.getItem('token'),
    getUser: () => JSON.parse(localStorage.getItem('user') || 'null'),
    isAdmin: () => auth.getUser()?.role === 'admin',
    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
    },
    requireAuth: () => { if (!auth.getToken()) window.location.href = '/'; },
    requireAdmin: () => { if (!auth.isAdmin()) window.location.href = '/dashboard.html'; }
};

// Global exports
window.api = api;
window.showToast = showToast;
window.openModal = openModal;
window.closeModal = closeModal;
window.formatDate = formatDate;
window.statusLabel = statusLabel;
window.auth = auth;
window.debounce = debounce;
