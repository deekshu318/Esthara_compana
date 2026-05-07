document.addEventListener('DOMContentLoaded', async () => {
    auth.requireAuth();
    auth.requireAdmin();
    renderHeader();
    renderSidebar();

    const statsGrid = document.getElementById('admin-stats-grid');
    const taskChart = document.getElementById('task-chart');
    const usersList = document.getElementById('admin-users-list');
    const projectsList = document.getElementById('admin-projects-list');
    const userSearch = document.getElementById('user-search');

    let allUsers = [];

    window.switchTab = (tab) => {
        document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.textContent.toLowerCase() === tab));
        document.getElementById('overview-section').style.display = tab === 'overview' ? 'block' : 'none';
        document.getElementById('users-section').style.display = tab === 'users' ? 'block' : 'none';
        document.getElementById('projects-section').style.display = tab === 'projects' ? 'block' : 'none';
        
        if (tab === 'overview') loadStats();
        if (tab === 'users') loadUsers();
        if (tab === 'projects') loadProjects();
    };

    async function loadStats() {
        try {
            const stats = await api.get('/admin/stats');
            
            statsGrid.innerHTML = `
                <div class="card stat-card">
                    <span class="label">Total Users</span>
                    <span class="number">${stats.total_users}</span>
                </div>
                <div class="card stat-card">
                    <span class="label">Total Projects</span>
                    <span class="number">${stats.total_projects}</span>
                </div>
                <div class="card stat-card">
                    <span class="label">Total Tasks</span>
                    <span class="number">${stats.total_tasks}</span>
                </div>
                <div class="card stat-card">
                    <span class="label">Active Projects</span>
                    <span class="number">${stats.active_projects}</span>
                </div>
                <div class="card stat-card">
                    <span class="label">Completed Today</span>
                    <span class="number" style="color: var(--success);">${stats.tasks_completed_today}</span>
                </div>
                <div class="card stat-card">
                    <span class="label">Weekly Done</span>
                    <span class="number">${stats.tasks_completed_week}</span>
                </div>
            `;

            // Render Chart
            taskChart.innerHTML = '';
            const total = stats.total_tasks || 1;
            renderBar('To Do', (stats.tasks_by_status?.todo || 0), total, '#64748b');
            renderBar('In Progress', (stats.tasks_by_status?.in_progress || 0), total, 'var(--accent)');
            renderBar('Done', (stats.tasks_by_status?.done || 0), total, 'var(--success)');
        } catch (err) {}
    }

    function renderBar(label, count, total, color) {
        const percent = (count / total * 100);
        const wrapper = document.createElement('div');
        wrapper.className = 'chart-bar-wrapper';
        wrapper.innerHTML = `
            <div class="chart-label">
                <span>${label}</span>
                <span>${count} (${Math.round(percent)}%)</span>
            </div>
            <div class="chart-bar-bg">
                <div class="chart-bar-fill" style="width: ${percent}%; background: ${color};"></div>
            </div>
        `;
        taskChart.appendChild(wrapper);
    }

    async function loadUsers() {
        try {
            allUsers = await api.get('/admin/users');
            renderUsers(allUsers);
        } catch (err) {}
    }

    function renderUsers(users) {
        usersList.innerHTML = users.map(u => `
            <tr>
                <td>
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 32px; height: 32px; background: var(--bg-hover); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700;">${u.name.charAt(0)}</div>
                        <span style="font-weight: 600;">${u.name}</span>
                    </div>
                </td>
                <td style="color: var(--text-muted);">${u.email}</td>
                <td>
                    <span class="badge badge-${u.role} role-badge-btn" 
                          onclick="changeUserRole('${u.id}', '${u.role}')"
                          title="${u.id === auth.getUser().id ? "Can't change your own role" : "Click to toggle role"}">
                        ${u.role}
                    </span>
                </td>
                <td style="font-size: 0.85rem;">${formatDate(u.created_at)}</td>
                <td>${u.projects_count}</td>
                <td>${u.tasks_assigned_count}</td>
                <td></td>
            </tr>
        `).join('');
    }

    window.changeUserRole = async (userId, currentRole) => {
        if (userId === auth.getUser().id) return;
        
        const newRole = currentRole === 'admin' ? 'member' : 'admin';
        if (!confirm(`Change ${currentRole} to ${newRole}?`)) return;

        try {
            await api.patch(`/admin/users/${userId}/role`, { role: newRole });
            showToast('User role updated');
            loadUsers();
        } catch (err) {}
    };

    async function loadProjects() {
        try {
            const projects = await api.get('/admin/projects');
            projectsList.innerHTML = projects.map(p => `
                <tr>
                    <td><div style="font-weight: 600;">${p.name}</div></td>
                    <td><span style="font-size: 0.85rem;">${p.owner_name}</span></td>
                    <td>${p.member_count}</td>
                    <td>${p.task_count} (Done: ${Math.round(p.completion_rate)}%)</td>
                    <td><span class="badge badge-${p.status}">${p.status}</span></td>
                    <td style="font-size: 0.85rem; color: var(--text-muted);">${formatDate(p.created_at)}</td>
                    <td>
                        <div style="display: flex; gap: 8px;">
                            <button class="btn btn-ghost" style="padding: 4px 8px; font-size: 0.75rem;" onclick="toggleProjectStatus('${p.id}', '${p.status}')">
                                ${p.status === 'active' ? 'Archive' : 'Unarchive'}
                            </button>
                            <button class="btn btn-ghost" style="padding: 4px 8px; font-size: 0.75rem; color: var(--danger); border-color: var(--danger);" onclick="deleteProject('${p.id}')">
                                Delete
                            </button>
                        </div>
                    </td>
                </tr>
            `).join('');
        } catch (err) {}
    }

    window.toggleProjectStatus = async (projectId, currentStatus) => {
        const newStatus = currentStatus === 'active' ? 'archived' : 'active';
        await api.patch(`/admin/projects/${projectId}/status`, { status: newStatus });
        showToast(`Project ${newStatus}`);
        loadProjects();
    };

    window.deleteProject = async (projectId) => {
        if (!confirm('PERMANENTLY delete this project and all its data? This cannot be undone.')) return;
        await api.del(`/admin/projects/${projectId}`);
        showToast('Project deleted forever');
        loadProjects();
    };

    userSearch.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        const filtered = allUsers.filter(u => 
            u.name.toLowerCase().includes(term) || 
            u.email.toLowerCase().includes(term)
        );
        renderUsers(filtered);
    });

    loadStats();
});
