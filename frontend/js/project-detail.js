// Project Detail Logic
document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const projectId = urlParams.get('id');
    if (!projectId) {
        window.location.href = '/projects';
        return;
    }

    const nameEl = document.getElementById('project-name');
    const taskList = document.getElementById('task-list');
    const membersList = document.getElementById('members-list');
    const taskForm = document.getElementById('task-form');
    
    let projectData = null;
    let isProjectAdmin = false;
    let currentView = 'list';

    // View Toggling
    const listBtn = document.getElementById('view-list-btn');
    const boardBtn = document.getElementById('view-board-btn');
    const listView = document.getElementById('list-view');
    const boardView = document.getElementById('board-view');

    if (listBtn) {
        listBtn.onclick = () => {
            currentView = 'list';
            listBtn.classList.add('active');
            boardBtn.classList.remove('active');
            listView.style.display = 'block';
            boardView.style.display = 'none';
            loadTasks();
        };
    }

    if (boardBtn) {
        boardBtn.onclick = () => {
            currentView = 'board';
            boardBtn.classList.add('active');
            listBtn.classList.remove('active');
            listView.style.display = 'none';
            boardView.style.display = 'block';
            loadTasks();
        };
    }

    // Tab Switching
    window.switchTab = (tab) => {
        document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.textContent.toLowerCase() === tab));
        document.getElementById('tasks-section').style.display = tab === 'tasks' ? 'block' : 'none';
        document.getElementById('members-section').style.display = tab === 'members' ? 'block' : 'none';
        if (tab === 'members') loadMembers();
    };

    async function loadProject() {
        try {
            projectData = await api.get(`/projects/${projectId}`);
            nameEl.textContent = projectData.name;
            document.getElementById('project-status-container').innerHTML = `<span class="badge badge-${projectData.status}">${projectData.status.toUpperCase()}</span>`;

            const user = JSON.parse(localStorage.getItem('user') || '{}');
            isProjectAdmin = projectData.owner_id === user.id || (projectData.members && projectData.members.find(m => m.user_id === user.id && m.role === 'admin'));

            if (isProjectAdmin) {
                document.getElementById('admin-add-member').style.display = 'block';
            }

            loadTasks();
        } catch (err) {
            console.error('Failed to load project:', err);
        }
    }

    async function loadTasks() {
        const status = document.getElementById('filter-status').value;
        const priority = document.getElementById('filter-priority').value;
        const overdue = document.getElementById('filter-overdue').checked;

        const params = {};
        if (status) params.status = status;
        if (priority) params.priority = priority;
        if (overdue) params.overdue = overdue;

        try {
            const tasks = await api.get(`/projects/${projectId}/tasks`, params);
            if (currentView === 'list') {
                renderListView(tasks);
            } else {
                renderBoardView(tasks);
            }
        } catch (err) {
            console.error('Failed to load tasks:', err);
        }
    }

    function renderListView(tasks) {
        taskList.innerHTML = tasks.length ? tasks.map(t => `
            <tr>
                <td style="font-weight: 600;">${t.title}</td>
                <td>${t.assignee_name || 'Unassigned'}</td>
                <td><span class="badge badge-${t.status}">${t.status.toUpperCase()}</span></td>
                <td><span class="priority-${t.priority}">${t.priority.toUpperCase()}</span></td>
                <td>${t.due_date ? new Date(t.due_date).toLocaleDateString() : '-'}</td>
                <td style="text-align: right;">
                    <button class="btn btn-ghost" style="padding: 4px 8px;" onclick="editTask('${t.id}')">Edit</button>
                </td>
            </tr>
        `).join('') : '<tr><td colspan="6" style="text-align: center; padding: 48px; color: var(--text-muted);">No tasks found.</td></tr>';
    }

    function renderBoardView(tasks) {
        const columns = ['todo', 'in_progress', 'done'];
        columns.forEach(col => {
            const container = document.getElementById(`tasks-${col}`);
            const colTasks = tasks.filter(t => t.status === col);
            document.getElementById(`${col.replace('_', '')}-count`).innerText = colTasks.length;
            
            container.innerHTML = colTasks.map(t => `
                <div class="kanban-card tilt-card" draggable="true" ondragstart="handleDragStart(event, '${t.id}')">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                        <span class="priority-${t.priority}" style="font-size: 0.7rem;">${t.priority.toUpperCase()}</span>
                    </div>
                    <div style="font-weight: 700; margin-bottom: 8px;">${t.title}</div>
                    <div style="font-size: 0.8rem; color: var(--text-muted);">${t.assignee_name || 'Unassigned'}</div>
                </div>
            `).join('');
        });

        // Add drop listeners
        document.querySelectorAll('.kanban-column').forEach(col => {
            col.ondragover = e => e.preventDefault();
            col.ondrop = async e => {
                e.preventDefault();
                const taskId = e.dataTransfer.getData('taskId');
                const newStatus = col.dataset.status;
                try {
                    await api.put(`/tasks/${taskId}`, { status: newStatus });
                    loadTasks();
                } catch (err) {
                    console.error('Failed to move task:', err);
                }
            };
        });
    }

    window.handleDragStart = (e, taskId) => {
        e.dataTransfer.setData('taskId', taskId);
    };

    window.openTaskModal = () => {
        document.getElementById('task-modal').classList.add('active');
        taskForm.reset();
        document.getElementById('modal-title').innerText = 'New Task';
    };

    window.closeModal = (id) => {
        document.getElementById(id).classList.remove('active');
    };

    taskForm.onsubmit = async (e) => {
        e.preventDefault();
        const data = {
            title: document.getElementById('t-title').value,
            description: document.getElementById('t-desc').value,
            status: document.getElementById('t-status').value,
            priority: document.getElementById('t-priority').value,
            due_date: document.getElementById('t-due').value || null,
            project_id: projectId
        };
        try {
            await api.post(`/projects/${projectId}/tasks`, data);
            closeModal('task-modal');
            loadTasks();
        } catch (err) {
            console.error('Failed to save task:', err);
        }
    };

    loadProject();
});
