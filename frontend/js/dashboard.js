// Dashboard Logic
document.addEventListener('DOMContentLoaded', async () => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const greetingEl = document.getElementById('greeting');
    const dateEl = document.getElementById('current-date');
    const statsGrid = document.getElementById('stats-grid');
    const tasksList = document.getElementById('my-tasks-list');

    if (!greetingEl) return;

    // Update Greeting
    const hour = new Date().getHours();
    const timeGreeting = hour < 12 ? 'morning' : (hour < 18 ? 'afternoon' : 'evening');
    greetingEl.textContent = `Good ${timeGreeting}, ${user.name?.split(' ')[0] || 'User'}`;
    dateEl.textContent = new Date().toLocaleDateString('en-US', { 
        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' 
    });

    async function loadDashboard() {
        try {
            const data = await api.get('/dashboard/stats');
            renderStats(data);
            renderTasks(data.my_tasks);
        } catch (err) {
            console.error('Dashboard load failed:', err);
        }
    }

    function renderStats(stats) {
        statsGrid.innerHTML = `
            <div class="card stat-card tilt-card">
                <div style="color: var(--text-muted); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 12px;">Total Projects</div>
                <div style="font-size: 2.5rem; font-weight: 800;">${stats.total_projects}</div>
            </div>
            <div class="card stat-card tilt-card">
                <div style="color: var(--text-muted); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 12px;">Total Tasks</div>
                <div style="font-size: 2.5rem; font-weight: 800;">${stats.total_tasks}</div>
            </div>
            <div class="card stat-card tilt-card">
                <div style="color: var(--text-muted); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 12px;">In Progress</div>
                <div style="font-size: 2.5rem; font-weight: 800; color: var(--accent);">${stats.tasks_by_status.in_progress}</div>
            </div>
            <div class="card stat-card tilt-card">
                <div style="color: var(--text-muted); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 12px;">Overdue</div>
                <div style="font-size: 2.5rem; font-weight: 800; color: var(--danger);">${stats.overdue_tasks}</div>
            </div>
        `;
    }

    function renderTasks(tasks) {
        if (!tasks || tasks.length === 0) {
            tasksList.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 64px 24px;">
                        <div style="color: var(--text-muted); margin-bottom: 16px;">No tasks assigned to you yet.</div>
                        <a href="/projects" class="btn btn-ghost btn-pill">Explore Projects</a>
                    </td>
                </tr>
            `;
        } else {
            tasksList.innerHTML = tasks.map(t => {
                const isOverdue = t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done';
                return `
                    <tr onclick="location.href='/project-detail?id=${t.project_id}'" style="cursor: pointer;">
                        <td><div style="font-weight: 600;">${t.title}</div></td>
                        <td style="color: var(--text-muted); font-size: 0.85rem;">${t.project_name}</td>
                        <td><span class="badge badge-${t.status}">${t.status.toUpperCase()}</span></td>
                        <td><span class="priority-${t.priority}">${t.priority.toUpperCase()}</span></td>
                        <td style="color: ${isOverdue ? 'var(--danger)' : 'var(--text-muted)'}">${t.due_date ? new Date(t.due_date).toLocaleDateString() : '-'}</td>
                    </tr>
                `;
            }).join('');
        }
    }

    loadDashboard();
});
