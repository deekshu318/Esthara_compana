// Global Auth & UI Initialization
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const path = window.location.pathname;

    // 1. Auth Guard
    const publicPaths = ['/', '/index.html'];
    if (!token && !publicPaths.includes(path)) {
        window.location.href = '/';
        return;
    }

    // 2. Role Guard for Admin
    if (path.includes('admin') && user.role !== 'admin') {
        window.location.href = '/dashboard';
        return;
    }

    // 3. Inject Custom Cursor
    if (!document.getElementById('cursor-dot')) {
        const dot = document.createElement('div');
        dot.id = 'cursor-dot';
        dot.className = 'cursor-dot';
        const ring = document.createElement('div');
        ring.id = 'cursor-ring';
        ring.className = 'cursor-ring';
        document.body.appendChild(dot);
        document.body.appendChild(ring);
        initCursor(dot, ring);
    }

    // 4. Initialize UI Components
    if (!publicPaths.includes(path)) {
        renderSidebar();
        renderHeader();
    }
});

function initCursor(dot, ring) {
    let mouseX = 0, mouseY = 0;
    let ringX = 0, ringY = 0;
    window.addEventListener('mousemove', e => {
        mouseX = e.clientX; mouseY = e.clientY;
        dot.style.left = `${mouseX}px`; dot.style.top = `${mouseY}px`;
    });
    const lerp = () => {
        ringX += (mouseX - ringX) * 0.12;
        ringY += (mouseY - ringY) * 0.12;
        ring.style.left = `${ringX}px`; ring.style.top = `${ringY}px`;
        requestAnimationFrame(lerp);
    };
    lerp();
    document.addEventListener('mouseover', e => {
        if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON' || e.target.closest('.tilt-card')) ring.classList.add('cursor-hover');
    });
    document.addEventListener('mouseout', e => {
        if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON' || e.target.closest('.tilt-card')) ring.classList.remove('cursor-hover');
    });
}

function renderSidebar() {
    const sidebar = document.getElementById('sidebar-container');
    if (!sidebar) return;
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const path = window.location.pathname;

    const navItems = [
        { name: 'Dashboard', icon: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', path: '/dashboard' },
        { name: 'Projects', icon: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z', path: '/projects' },
        { name: 'My Tasks', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6', path: '/projects' } // Placeholder for tasks
    ];

    if (user.role === 'admin') {
        navItems.push({ name: 'Admin', icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', path: '/admin' });
    }

    sidebar.innerHTML = `
        <div style="padding: 32px; border-bottom: 1px solid var(--border);">
            <div style="display: flex; align-items: center; gap: 12px;">
                <div style="width: 32px; height: 32px; background: var(--accent); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 800; color: var(--bg-base);">T</div>
                <span style="font-family: 'Syne'; font-weight: 700; font-size: 1.25rem;">Taskr<span style="color: var(--accent);">a</span></span>
            </div>
        </div>
        <div style="padding: 24px; display: flex; flex-direction: column; gap: 8px; flex: 1;">
            ${navItems.map(item => `
                <a href="${item.path}" class="nav-item ${path.includes(item.path) ? 'active' : ''}" style="display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 12px; text-decoration: none; color: ${path.includes(item.path) ? 'white' : 'var(--text-muted)'}; background: ${path.includes(item.path) ? 'rgba(255,255,255,0.05)' : 'transparent'}; font-size: 0.9rem; font-weight: 500; transition: all 0.2s;">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${item.icon}"/></svg>
                    ${item.name}
                </a>
            `).join('')}
        </div>
        <div style="padding: 24px; border-top: 1px solid var(--border);">
            <button onclick="logout()" style="width: 100%; background: none; border: none; color: var(--danger); display: flex; align-items: center; gap: 12px; padding: 12px; cursor: pointer; font-size: 0.9rem; font-weight: 600;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
                Logout
            </button>
        </div>
    `;
}

function renderHeader() {
    const header = document.getElementById('header-container');
    if (!header) return;
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    header.innerHTML = `
        <div style="display: flex; align-items: center; gap: 24px;">
            <div style="display: flex; align-items: center; gap: 12px;">
                <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--bg-hover); display: flex; align-items: center; justify-content: center; font-weight: 700; color: var(--accent);">
                    ${user.name?.charAt(0) || 'U'}
                </div>
                <div>
                    <div style="font-size: 0.9rem; font-weight: 600;">${user.name || 'User'}</div>
                    <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: capitalize;">${user.role || 'Member'}</div>
                </div>
            </div>
        </div>
    `;
}

window.logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
};
