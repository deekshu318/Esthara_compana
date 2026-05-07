document.addEventListener('DOMContentLoaded', () => {
    // Redirect if already logged in
    if (localStorage.getItem('token')) {
        window.location.href = '/dashboard.html';
        return;
    }

    const loginForm = document.getElementById('login-form-element');
    const registerForm = document.getElementById('register-form-element');

    // Global Helpers
    window.switchAuthTab = (tab) => {
        document.querySelectorAll('.auth-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.textContent.toLowerCase() === tab);
        });
        document.querySelectorAll('.auth-form').forEach(form => {
            form.style.display = form.id === `${tab}-form` ? 'block' : 'none';
        });
    };

    window.togglePass = (id) => {
        const input = document.getElementById(id);
        input.type = input.type === 'password' ? 'text' : 'password';
    };

    window.prefillAuth = (email, password) => {
        document.getElementById('login-email').value = email;
        document.getElementById('login-password').value = password;
    };

    // Validation
    const validateForm = (data, isRegister = false) => {
        if (!data.email || !data.password) return 'Missing required fields';
        if (data.password.length < 8) return 'Password must be at least 8 characters';
        if (isRegister && data.password !== data.confirm) return 'Passwords do not match';
        return null;
    };

    // Login Handler
    loginForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        const submitBtn = document.getElementById('login-submit');

        const error = validateForm({ email, password });
        if (error) {
            showToast(error, 'error');
            return;
        }

        submitBtn.classList.add('btn-loading');

        // Artificial delay (1.2s) as requested
        await new Promise(r => setTimeout(r, 1200));

        try {
            const formData = new FormData();
            formData.append('username', email);
            formData.append('password', password);

            const data = await api.post('/auth/login', formData);
            localStorage.setItem('token', data.access_token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            showToast('Identity verified. Entering system...', 'success');
            setTimeout(() => window.location.href = '/dashboard.html', 800);
        } catch (err) {
            submitBtn.classList.remove('btn-loading');
        }
    });

    // Register Handler
    registerForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('reg-name').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const confirm = document.getElementById('reg-confirm').value;
        const submitBtn = document.getElementById('reg-submit');

        const error = validateForm({ email, password, confirm }, true);
        if (error) {
            showToast(error, 'error');
            return;
        }

        submitBtn.classList.add('btn-loading', 'reg-loading');

        await new Promise(r => setTimeout(r, 1200));

        try {
            const data = await api.post('/auth/register', { name, email, password });
            localStorage.setItem('token', data.access_token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            showToast('Account created. Access granted.', 'success');
            setTimeout(() => window.location.href = '/dashboard.html', 800);
        } catch (err) {
            submitBtn.classList.remove('btn-loading', 'reg-loading');
        }
    });
});
