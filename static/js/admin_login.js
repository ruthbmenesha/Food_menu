document.getElementById('login-form').addEventListener('submit', async function (event) {
    event.preventDefault()

    var username = document.getElementById('username').value
    var password = document.getElementById('password').value
    var errorEl = document.getElementById('login-error')
    errorEl.style.display = 'none'

    var response = await fetch('/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username, password: password })
    })

    var data = await response.json()

    if (!response.ok) {
        errorEl.textContent = data.error || 'Login failed'
        errorEl.style.display = 'block'
        return
    }

    localStorage.setItem('gebeta_admin_token', data.token)
    window.location.href = '/admin/dashboard'
})
