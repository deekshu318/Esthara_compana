document.addEventListener('DOMContentLoaded', async () => {
    auth.requireAuth();
    renderHeader();
    renderSidebar();

    const projectsGrid = document.getElementById('projects-grid');
    const projectForm = document.getElementById('project-form');

    // Auto-open modal if query param 'new' is true
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('new') === 'true') {
        openModal('project-modal');
    }

    async function loadProjects() {
        try {
            const data = await api.get('/projects/');
            const projects = data.items || [];
            
            projectsGrid.innerHTML = projects.map(p => {
                const total = p.task_counts ? (p.task_counts.todo + p.task_counts.in_progress + p.task_counts.done) : 0;
                const done = p.task_counts ? p.task_counts.done : 0;
                const progress = total > 0 ? (done / total * 100) : 0;

                return `
                    <div class="card" style="display: flex; flex-direction: column; gap: 16px; transition: transform 0.2s;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                            <h3 class="font-heading" style="font-size: 1.25rem;">${p.name}</h3>
                            <span class="badge badge-${p.status}">${p.status}</span>
                        </div>
                        <p style="color: var(--text-muted); font-size: 0.9rem; flex: 1; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                            ${p.description || 'No description provided.'}
                        </p>
                        
                        <div style="margin: 8px 0;">
                            <div style="display: flex; justify-content: space-between; font-size: 0.75rem; margin-bottom: 6px; color: var(--text-muted);">
                                <span>Progress</span>
                                <span>${Math.round(progress)}%</span>
                            </div>
                            <div style="height: 6px; background: var(--bg-hover); border-radius: 3px; overflow: hidden;">
                                <div style="height: 100%; width: ${progress}%; background: var(--accent); transition: width 1s ease-out;"></div>
                            </div>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border); padding-top: 16px; margin-top: 8px;">
                            <div style="display: flex; align-items: center; gap: 6px; color: var(--text-muted); font-size: 0.85rem;">
                                👥 <span>${p.member_count} members</span>
                            </div>
                            <a href="/project-detail.html?id=${p.id}" style="color: var(--accent-light); font-weight: 600; text-decoration: none; font-size: 0.9rem;">Open →</a>
                        </div>
                    </div>
                `;
            }).join('');

            // Add hover effect via JS for dynamic elements if needed, or CSS handles it
        } catch (err) {
            console.error('Projects load failed', err);
        }
    }

    projectForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('p-name').value;
        const description = document.getElementById('p-desc').value;

        try {
            await api.post('/projects/', { name, description });
            showToast('Project created successfully!');
            closeModal('project-modal');
            projectForm.reset();
            loadProjects();
        } catch (err) {
            // Error handled by api.js
        }
    });

    loadProjects();
});
