// Authentication Logic
document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form-element');
    const registerForm = document.getElementById('register-form-element');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            const btn = document.getElementById('login-submit');
            const errorDiv = document.getElementById('login-error');

            setLoading(btn, true, 'Verifying Identity...');
            errorDiv.style.display = 'none';

            try {
                const response = await api.login(email, password);
                if (response.access_token) {
                    localStorage.setItem('token', response.access_token);
                    const user = await api.getMe();
                    localStorage.setItem('user', JSON.stringify(user));
                    window.location.href = '/dashboard';
                } else {
                    throw new Error(response.message || 'Access Denied');
                }
            } catch (err) {
                errorDiv.innerText = err.message || 'Invalid credentials or system error';
                errorDiv.style.display = 'block';
            } finally {
                setLoading(btn, false, 'Initialize Session');
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('reg-name').value;
            const email = document.getElementById('reg-email').value;
            const password = document.getElementById('reg-password').value;
            const confirm = document.getElementById('reg-confirm').value;
            const btn = document.getElementById('reg-submit');
            const errorDiv = document.getElementById('register-error');

            if (password !== confirm) {
                errorDiv.innerText = 'Access keys do not match';
                errorDiv.style.display = 'block';
                return;
            }

            setLoading(btn, true, 'Creating Identity...');
            errorDiv.style.display = 'none';

            try {
                const response = await api.register(email, password, name);
                if (response.success) {
                    // Auto login after register
                    const loginRes = await api.login(email, password);
                    localStorage.setItem('token', loginRes.access_token);
                    const user = await api.getMe();
                    localStorage.setItem('user', JSON.stringify(user));
                    window.location.href = '/dashboard';
                } else {
                    throw new Error(response.message || 'Registration failed');
                }
            } catch (err) {
                errorDiv.innerText = err.message || 'Identity creation failed';
                errorDiv.style.display = 'block';
            } finally {
                setLoading(btn, false, 'Create Account');
            }
        });
    }
});

function setLoading(btn, isLoading, text) {
    if (isLoading) {
        btn.disabled = true;
        btn.innerHTML = `<span class="loading-spinner"></span> ${text}`;
        btn.style.opacity = '0.7';
    } else {
        btn.disabled = false;
        btn.innerText = text;
        btn.style.opacity = '1';
    }
}

function switchAuthTab(tab) {
    const loginForm = document.getElementById('login-form');
    const regForm = document.getElementById('register-form');
    const btns = document.querySelectorAll('.auth-tab-btn');

    if (tab === 'login') {
        loginForm.classList.add('active');
        regForm.style.display = 'none';
        btns[0].classList.add('active');
        btns[1].classList.remove('active');
    } else {
        loginForm.classList.remove('active');
        regForm.style.display = 'block';
        btns[0].classList.remove('active');
        btns[1].classList.add('active');
    }
}

function togglePass(id) {
    const input = document.getElementById(id);
    input.type = input.type === 'password' ? 'text' : 'password';
}

function prefillAuth(email, pass) {
    const emailField = document.getElementById('login-email');
    const passField = document.getElementById('login-password');
    if (emailField && passField) {
        emailField.value = email;
        passField.value = pass;
    }
}
