document.addEventListener('DOMContentLoaded', async () => {
    auth.requireAuth();
    renderHeader();
    renderSidebar();

    const user = auth.getUser();
    const greetingEl = document.getElementById('greeting');
    const dateEl = document.getElementById('current-date');
    const statsGrid = document.getElementById('stats-grid');
    const tasksList = document.getElementById('my-tasks-list');

    // Update Greeting
    const hour = new Date().getHours();
    const timeGreeting = hour < 12 ? 'morning' : (hour < 18 ? 'afternoon' : 'evening');
    greetingEl.textContent = `Good ${timeGreeting}, ${user.name.split(' ')[0]}`;
    dateEl.textContent = new Date().toLocaleDateString('en-US', { 
        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' 
    });

    async function loadDashboard() {
        const CACHE_KEY = `dashboard_stats_${user.id}`;
        const cachedData = localStorage.getItem(CACHE_KEY);
        const now = Date.now();

        if (cachedData) {
            const { data, timestamp } = JSON.parse(cachedData);
            if (now - timestamp < 60000) { // 60s cache
                renderStats(data);
                renderTasks(data.my_tasks);
                // Still fetch in background to refresh
                fetchAndCache(CACHE_KEY);
                return;
            }
        }

        await fetchAndCache(CACHE_KEY);
    }

    async function fetchAndCache(key) {
        try {
            const data = await api.get('/dashboard/stats');
            localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
            renderStats(data);
            renderTasks(data.my_tasks);
        } catch (err) {}
    }

    function renderStats(stats) {
        statsGrid.innerHTML = `
            <div class="card stat-card">
                <span class="label">Total Projects</span>
                <span class="number">${stats.total_projects}</span>
            </div>
            <div class="card stat-card">
                <span class="label">Total Tasks</span>
                <span class="number">${stats.total_tasks}</span>
            </div>
            <div class="card stat-card">
                <span class="label">In Progress</span>
                <span class="number">${stats.tasks_by_status.in_progress}</span>
            </div>
            <div class="card stat-card">
                <span class="label">Overdue</span>
                <span class="number" style="color: var(--danger);">${stats.overdue_tasks}</span>
            </div>
        `;
    }

    function renderTasks(tasks) {
        if (tasks.length === 0) {
            tasksList.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 32px; color: var(--text-muted);">No tasks assigned to you.</td></tr>';
        } else {
            tasksList.innerHTML = tasks.map(t => {
                const isOverdue = t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done';
                return `
                    <tr onclick="location.href='/project-detail.html?id=${t.project_id}'" style="cursor: pointer;">
                        <td><div style="font-weight: 600;">${t.title}</div></td>
                        <td style="color: var(--text-muted); font-size: 0.85rem;">${t.project_name}</td>
                        <td><span class="badge badge-${t.status}">${statusLabel(t.status)}</span></td>
                        <td><span class="badge badge-${t.priority}">${t.priority}</span></td>
                        <td style="color: ${isOverdue ? 'var(--danger)' : 'var(--text-muted)'}">${formatDate(t.due_date)}</td>
                    </tr>
                `;
            }).join('');
        }
    }

    loadDashboard();
});
