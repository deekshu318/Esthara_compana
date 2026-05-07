document.addEventListener('DOMContentLoaded', () => {
    // Redirect if already logged in
    if (auth.getToken()) {
        window.location.href = '/dashboard.html';
        return;
    }

    const loginForm = document.getElementById('login-form-element');
    const registerForm = document.getElementById('register-form-element');
    const regPassword = document.getElementById('reg-password');
    const strengthBar = document.getElementById('strength-bar');
    const strengthText = document.getElementById('strength-text');

    // Tab Switching
    window.switchTab = (tab) => {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.textContent.toLowerCase() === tab);
        });
        document.querySelectorAll('.form-container').forEach(form => {
            form.classList.toggle('active', form.id === `${tab}-form`);
        });
    };

    // Toggle Password Visibility
    window.togglePassword = (id) => {
        const input = document.getElementById(id);
        input.type = input.type === 'password' ? 'text' : 'password';
    };

    // Password Strength Meter
    regPassword?.addEventListener('input', (e) => {
        const val = e.target.value;
        let score = 0;
        let requirements = [];

        if (val.length >= 8) score += 50; else requirements.push('min 8 chars');
        if (/\d/.test(val)) score += 50; else requirements.push('at least 1 digit');

        strengthBar.style.width = `${score}%`;
        if (score === 0) strengthBar.style.background = 'var(--danger)';
        else if (score === 50) strengthBar.style.background = 'var(--warning)';
        else strengthBar.style.background = 'var(--success)';

        strengthText.textContent = score === 100 ? 'Password looks strong' : `Requires: ${requirements.join(', ')}`;
    });

    // Login Handler
    loginForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const formData = new FormData();
            formData.append('username', email);
            formData.append('password', password);

            const data = await api.post('/auth/login', formData);
            localStorage.setItem('token', data.access_token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            showToast('Welcome back!', 'success');
            setTimeout(() => window.location.href = '/dashboard.html', 500);
        } catch (err) {
            // Error handled by api.js toast
        }
    });

    // Register Handler
    registerForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('reg-name').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const confirm = document.getElementById('reg-confirm').value;

        if (password !== confirm) {
            showToast('Passwords do not match', 'error');
            return;
        }

        try {
            const data = await api.post('/auth/register', { name, email, password });
            localStorage.setItem('token', data.access_token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            showToast('Account created successfully!', 'success');
            setTimeout(() => window.location.href = '/dashboard.html', 500);
        } catch (err) {
            // Error handled by api.js toast
        }
    });

    // Demo Prefill
    window.prefillDemo = (email, password) => {
        document.getElementById('login-email').value = email;
        document.getElementById('login-password').value = password;
        showToast('Demo credentials filled', 'info');
    };
});
