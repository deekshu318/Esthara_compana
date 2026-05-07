/**
 * Shared Header Component
 */
function renderHeader() {
    const user = auth.getUser();
    if (!user) return;

    const header = document.createElement('header');
    header.style.display = 'flex';
    header.style.justifyContent = 'space-between';
    header.style.alignItems = 'center';
    header.style.padding = '16px 32px';
    header.style.background = 'var(--bg-surface)';
    header.style.borderBottom = '1px solid var(--border)';
    header.style.marginBottom = '24px';
    header.style.position = 'sticky';
    header.style.top = '0';
    header.style.zIndex = '50';

    header.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
            <div style="width: 32px; height: 32px; background: var(--accent); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 800; color: var(--bg-base);">T</div>
            <span style="font-family: 'Syne'; font-weight: 700; font-size: 1.25rem;">Taskr<span style="color: var(--accent);">a</span></span>
        </div>
        <div style="display: flex; align-items: center; gap: 24px;">
            <div style="display: flex; align-items: center; gap: 12px;">
                <div style="text-align: right;">
                    <div style="font-weight: 600; font-size: 0.9rem;">${user.name}</div>
                    <div class="badge badge-${user.role}" style="font-size: 0.65rem;">${user.role}</div>
                </div>
                <div style="width: 36px; height: 36px; background: var(--bg-hover); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; color: var(--accent-light);">
                    ${user.name.charAt(0)}
                </div>
            </div>
            <button onclick="handleLogout()" class="btn btn-ghost" style="padding: 6px 12px; font-size: 0.8rem;">Logout</button>
        </div>
    `;

    document.body.prepend(header);
}

function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
}

// Sidebar Component
function renderSidebar() {
    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';
    
    const navItems = [
        { label: 'Dashboard', icon: '📊', path: '/dashboard.html' },
        { label: 'Projects', icon: '📁', path: '/projects.html' },
        { label: 'My Tasks', icon: '✅', path: '/dashboard.html' }
    ];

    if (auth.isAdmin()) {
        navItems.push({ label: 'Admin', icon: '🛡️', path: '/admin.html' });
    }

    sidebar.innerHTML = `
        <div style="padding: 24px; display: flex; flex-direction: column; gap: 8px; flex: 1;">
            ${navItems.map(item => `
                <a href="${item.path}" class="btn" style="justify-content: flex-start; background: ${window.location.pathname.includes(item.path) ? 'var(--accent-dim)' : 'transparent'}; color: ${window.location.pathname.includes(item.path) ? 'var(--accent-light)' : 'var(--text-muted)'};">
                    <span>${item.icon}</span>
                    <span>${item.label}</span>
                </a>
            `).join('')}
        </div>
        <div style="padding: 24px; border-top: 1px solid var(--border);">
            <div style="font-size: 0.75rem; color: var(--text-muted);">© 2026 Taskra Project</div>
        </div>
    `;

    document.body.appendChild(sidebar);
}

window.renderHeader = renderHeader;
window.renderSidebar = renderSidebar;
window.handleLogout = handleLogout;

// Helpers
window.statusLabel = (status) => {
    return status.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

window.formatDate = (dateStr) => {
    if (!dateStr) return 'No date';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

window.debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};
