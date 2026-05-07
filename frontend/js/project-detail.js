document.addEventListener('DOMContentLoaded', async () => {
    auth.requireAuth();
    renderHeader();
    renderSidebar();

    const urlParams = new URLSearchParams(window.location.search);
    const projectId = urlParams.get('id');
    if (!projectId) {
        window.location.href = '/projects.html';
        return;
    }

    const nameEl = document.getElementById('project-name');
    const taskList = document.getElementById('task-list');
    const membersList = document.getElementById('members-list');
    const taskForm = document.getElementById('task-form');
    const addMemberForm = document.getElementById('add-member-form');
    const assigneeSelect = document.getElementById('t-assignee');

    let projectData = null;
    let isProjectAdmin = false;
    let currentView = 'list';

    // View Toggling
    const listBtn = document.getElementById('view-list-btn');
    const boardBtn = document.getElementById('view-board-btn');
    const listView = document.getElementById('list-view');
    const boardView = document.getElementById('board-view');

    listBtn.onclick = () => {
        currentView = 'list';
        listBtn.classList.add('active');
        boardBtn.classList.remove('active');
        listView.style.display = 'block';
        boardView.style.display = 'none';
        loadTasks();
    };

    boardBtn.onclick = () => {
        currentView = 'board';
        boardBtn.classList.add('active');
        listBtn.classList.remove('active');
        listView.style.display = 'none';
        boardView.style.display = 'block';
        loadTasks();
    };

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
            document.getElementById('project-status-container').innerHTML = `<span class="badge badge-${projectData.status}">${statusLabel(projectData.status)}</span>`;

            const user = auth.getUser();
            const membership = projectData.members.find(m => m.user_id === user.id);
            isProjectAdmin = projectData.owner_id === user.id || (membership && membership.role === 'admin');

            if (isProjectAdmin) {
                nameEl.contentEditable = true;
                nameEl.addEventListener('blur', updateProjectName);
                document.getElementById('admin-add-member').style.display = 'block';
            }

            assigneeSelect.innerHTML = '<option value="">Unassigned</option>' + 
                projectData.members.map(m => `<option value="${m.user_id}">${m.name}</option>`).join('');

            loadTasks();
        } catch (err) {}
    }

    async function updateProjectName() {
        const newName = nameEl.textContent.trim();
        if (newName === projectData.name) return;
        try {
            await api.put(`/projects/${projectId}`, { name: newName });
            projectData.name = newName;
            showToast('Project updated');
        } catch (err) { nameEl.textContent = projectData.name; }
    }

    const loadTasksDebounced = debounce(loadTasks, 300);

    async function loadTasks() {
        const status = document.getElementById('filter-status').value;
        const priority = document.getElementById('filter-priority').value;
        const overdue = document.getElementById('filter-overdue').checked;

        try {
            const tasks = await api.get(`/projects/${projectId}/tasks`, { status, priority, overdue });
            
            if (currentView === 'list') {
                renderListView(tasks);
            } else {
                renderBoardView(tasks);
            }
        } catch (err) {}
    }

    function renderListView(tasks) {
        taskList.innerHTML = tasks.map(t => `
            <tr onclick="openTaskModal('${t.id}')" style="cursor: pointer;">
                <td><div style="font-weight: 600;">${t.title}</div></td>
                <td>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 24px; height: 24px; background: var(--bg-hover); border-radius: 50%; font-size: 0.7rem; display: flex; align-items: center; justify-content: center;">
                            ${t.assignee_name ? t.assignee_name.charAt(0) : '?'}
                        </div>
                        <span style="font-size: 0.85rem;">${t.assignee_name || 'Unassigned'}</span>
                    </div>
                </td>
                <td><span class="badge badge-${t.status}">${statusLabel(t.status)}</span></td>
                <td><span class="badge badge-${t.priority}">${t.priority}</span></td>
                <td><span style="font-size: 0.85rem; color: var(--text-muted);">${formatDate(t.due_date)}</span></td>
                <td>
                    ${isProjectAdmin ? `<button class="btn btn-ghost" style="padding: 4px 8px; color: var(--danger); border: none;" onclick="event.stopPropagation(); deleteTask('${t.id}')">🗑️</button>` : ''}
                </td>
            </tr>
        `).join('');
    }

    function renderBoardView(tasks) {
        const columns = { todo: [], in_progress: [], done: [] };
        tasks.forEach(t => columns[t.status]?.push(t));

        ['todo', 'in_progress', 'done'].forEach(status => {
            const container = document.getElementById(`tasks-${status}`);
            const countEl = document.getElementById(`${status.replace('_', '')}-count`);
            countEl.textContent = columns[status].length;
            
            container.innerHTML = columns[status].map(t => `
                <div class="kanban-card" draggable="true" ondragstart="handleDragStart(event, '${t.id}')" onclick="openTaskModal('${t.id}')">
                    <div style="font-weight: 600; margin-bottom: 8px;">${t.title}</div>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <span class="badge badge-${t.priority}" style="font-size: 0.6rem;">${t.priority}</span>
                        <div style="width: 20px; height: 20px; background: var(--bg-surface); border-radius: 50%; font-size: 0.6rem; display: flex; align-items: center; justify-content: center;">
                            ${t.assignee_name ? t.assignee_name.charAt(0) : '?'}
                        </div>
                    </div>
                </div>
            `).join('');
        });

        setupDragAndDrop();
    }

    // Drag and Drop
    window.handleDragStart = (e, taskId) => {
        e.dataTransfer.setData('taskId', taskId);
        e.target.classList.add('dragging');
    };

    function setupDragAndDrop() {
        document.querySelectorAll('.kanban-column').forEach(col => {
            col.ondragover = (e) => e.preventDefault();
            col.ondrop = async (e) => {
                e.preventDefault();
                const taskId = e.dataTransfer.getData('taskId');
                const newStatus = col.dataset.status;
                
                try {
                    await api.patch(`/projects/${projectId}/tasks/${taskId}`, { status: newStatus });
                    showToast('Task updated');
                    loadTasks();
                } catch (err) {}
            };
        });
    }

    // Task Modal Handlers
    window.openTaskModal = async (taskId = null) => {
        const modal = document.getElementById('task-modal');
        const title = document.getElementById('task-modal-title');
        taskForm.reset();
        document.getElementById('task-id').value = taskId || '';

        if (taskId) {
            title.textContent = 'Edit Task';
            const task = await api.get(`/projects/${projectId}/tasks/${taskId}`);
            document.getElementById('t-title').value = task.title;
            document.getElementById('t-desc').value = task.description || '';
            document.getElementById('t-status').value = task.status;
            document.getElementById('t-priority').value = task.priority;
            document.getElementById('t-assignee').value = task.assignee_id || '';
            document.getElementById('t-due').value = task.due_date || '';
        } else { title.textContent = 'Add Task'; }
        openModal('task-modal');
    };

    taskForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const taskId = document.getElementById('task-id').value;
        const taskIn = {
            title: document.getElementById('t-title').value,
            description: document.getElementById('t-desc').value,
            status: document.getElementById('t-status').value,
            priority: document.getElementById('t-priority').value,
            assignee_id: document.getElementById('t-assignee').value || null,
            due_date: document.getElementById('t-due').value || null
        };

        try {
            if (taskId) {
                await api.patch(`/projects/${projectId}/tasks/${taskId}`, taskIn);
                showToast('Task updated');
            } else {
                await api.post(`/projects/${projectId}/tasks`, taskIn);
                showToast('Task created');
            }
            closeModal('task-modal');
            loadTasks();
        } catch (err) {}
    });

    window.deleteTask = async (taskId) => {
        if (!confirm('Delete this task?')) return;
        await api.del(`/projects/${projectId}/tasks/${taskId}`);
        showToast('Task deleted');
        loadTasks();
    };

    window.loadMembers = () => {
        if (!projectData || !projectData.members) return;
        
        membersList.innerHTML = projectData.members.map(m => `
            <div class="card" style="display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="width: 40px; height: 40px; background: var(--bg-hover); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700;">
                        ${m.name.charAt(0)}
                    </div>
                    <div>
                        <div style="font-weight: 600;">${m.name}</div>
                        <div style="font-size: 0.8rem; color: var(--text-muted);">${m.email}</div>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <span class="badge badge-${m.role}">${m.role}</span>
                    ${isProjectAdmin && m.user_id !== projectData.owner_id ? `
                        <div style="display: flex; gap: 8px;">
                            <button class="btn btn-ghost" style="padding: 4px; border: none;" onclick="toggleMemberRole('${m.user_id}', '${m.role}')" title="Toggle Role">🔄</button>
                            <button class="btn btn-ghost" style="padding: 4px; border: none; color: var(--danger);" onclick="removeMember('${m.user_id}')" title="Remove Member">🗑️</button>
                        </div>
                    ` : ''}
                </div>
            </div>
        `).join('');
    };
    addMemberForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('m-email').value;
        const role = document.getElementById('m-role').value;
        try {
            await api.post(`/projects/${projectId}/members`, { email, role });
            showToast('Member added');
            addMemberForm.reset();
            loadProject();
        } catch (err) {}
    });

    window.toggleMemberRole = async (userId, currentRole) => {
        const newRole = currentRole === 'admin' ? 'member' : 'admin';
        await api.patch(`/projects/${projectId}/members/${userId}`, { role: newRole });
        showToast('Role updated');
        loadProject();
    };

    window.removeMember = async (userId) => {
        if (!confirm('Remove this member?')) return;
        await api.del(`/projects/${projectId}/members/${userId}`);
        showToast('Member removed');
        loadProject();
    };

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal('task-modal');
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
        
        if (e.key === 'n' || e.key === 'N') openTaskModal();
        if (e.key === '/') {
            e.preventDefault();
            document.getElementById('filter-status').focus();
        }
    });

    // Filters
    document.getElementById('filter-status').addEventListener('change', loadTasksDebounced);
    document.getElementById('filter-priority').addEventListener('change', loadTasksDebounced);
    document.getElementById('filter-overdue').addEventListener('change', loadTasksDebounced);

    loadProject();
});
