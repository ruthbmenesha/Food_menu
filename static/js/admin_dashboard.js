var token = localStorage.getItem('gebeta_admin_token')

if (!token) {
    window.location.href = '/admin/login-page'
}

function showMessage(text, isError) {
    var el = document.getElementById('dash-message')
    el.textContent = text
    el.className = isError ? 'error' : 'success'
    setTimeout(function () {
        el.textContent = ''
        el.className = ''
    }, 3000)
}

async function authFetch(url, options) {
    options = options || {}
    options.headers = options.headers || {}
    options.headers['Authorization'] = 'Bearer ' + token
    if (options.body) {
        options.headers['Content-Type'] = 'application/json'
    }

    var response = await fetch(url, options)

    if (response.status === 401) {
        localStorage.removeItem('gebeta_admin_token')
        window.location.href = '/admin/login-page'
        return null
    }

    if (response.status === 403) {
        showMessage('You do not have permission to do that.', true)
        return null
    }

    return response
}

async function loadAdminInfo() {
    var response = await authFetch('/admin/me')
    if (!response) return
    var data = await response.json()
    document.getElementById('admin-username').textContent = 'Logged in as ' + data.username
}

async function loadOrders() {
    var response = await authFetch('/admin/orders')
    if (!response) return
    var orders = await response.json()

    var body = document.getElementById('orders-body')
    body.innerHTML = ''

    for (var i = 0; i < orders.length; i++) {
        var order = orders[i]
        var itemsText = order.items.map(function (it) {
            return it.quantity + ' x ' + it.name
        }).join(', ')

        var row = document.createElement('tr')
        row.innerHTML =
            '<td>' + order.id + '</td>' +
            '<td>' + order.customer + '</td>' +
            '<td>' + itemsText + '</td>' +
            '<td>' + order.quantity + '</td>' +
            '<td>' + order.total_price + ' birr</td>' +
            '<td>' + order.created_at + '</td>' +
            '<td class="status-' + order.status + '">' + order.status + '</td>' +
            '<td class="row-actions"></td>'

        var actionsCell = row.querySelector('.row-actions')

        if (order.status !== 'Cancelled') {
            var cancelBtn = document.createElement('button')
            cancelBtn.className = 'cancel-btn'
            cancelBtn.textContent = 'Cancel'
            cancelBtn.onclick = function (id) {
                return function () { updateOrderStatus(id, 'Cancelled') }
            }(order.id)
            actionsCell.appendChild(cancelBtn)
        }

        if (order.status !== 'Completed') {
            var completeBtn = document.createElement('button')
            completeBtn.className = 'complete-btn'
            completeBtn.textContent = 'Complete'
            completeBtn.onclick = function (id) {
                return function () { updateOrderStatus(id, 'Completed') }
            }(order.id)
            actionsCell.appendChild(completeBtn)
        }

        var deleteBtn = document.createElement('button')
        deleteBtn.className = 'delete-btn'
        deleteBtn.textContent = 'Delete'
        deleteBtn.onclick = function (id) {
            return function () { deleteOrder(id) }
        }(order.id)
        actionsCell.appendChild(deleteBtn)

        body.appendChild(row)
    }
}

async function updateOrderStatus(id, status) {
    var response = await authFetch('/admin/orders/' + id, {
        method: 'PUT',
        body: JSON.stringify({ status: status })
    })
    if (!response) return
    var data = await response.json()
    if (!response.ok) {
        showMessage(data.error, true)
        return
    }
    showMessage('Order updated', false)
    loadOrders()
}

async function deleteOrder(id) {
    if (!confirm('Delete this order?')) return

    var response = await authFetch('/admin/orders/' + id, { method: 'DELETE' })
    if (!response) return
    var data = await response.json()
    if (!response.ok) {
        showMessage(data.error, true)
        return
    }
    showMessage('Order deleted', false)
    loadOrders()
}

async function addOrder() {
    var customer = document.getElementById('new-order-customer').value || 'Guest'
    var food = document.getElementById('new-order-food').value
    var qty = parseInt(document.getElementById('new-order-qty').value, 10)

    var response = await authFetch('/admin/orders', {
        method: 'POST',
        body: JSON.stringify({
            customer: customer,
            items: [{ name: food, quantity: qty }]
        })
    })
    if (!response) return
    var data = await response.json()
    if (!response.ok) {
        showMessage(data.error, true)
        return
    }
    showMessage('Order added', false)
    loadOrders()
}

async function loadMenu() {
    var response = await fetch('/menu')
    var menu = await response.json()

    var body = document.getElementById('menu-body')
    body.innerHTML = ''

    var foodSelect = document.getElementById('new-order-food')
    foodSelect.innerHTML = ''

    for (var name in menu) {
        var item = menu[name]

        var row = document.createElement('tr')
        row.innerHTML =
            '<td>' + name + '</td>' +
            '<td>' + item.price + ' birr</td>' +
            '<td>' + item.description + '</td>' +
            '<td>' + item.image + '</td>' +
            '<td class="row-actions"></td>'

        var actionsCell = row.querySelector('.row-actions')

        var editBtn = document.createElement('button')
        editBtn.className = 'edit-btn'
        editBtn.textContent = 'Edit Price'
        editBtn.onclick = function (itemName, currentPrice) {
            return function () { editMenuItem(itemName, currentPrice) }
        }(name, item.price)
        actionsCell.appendChild(editBtn)

        var deleteBtn = document.createElement('button')
        deleteBtn.className = 'delete-btn'
        deleteBtn.textContent = 'Delete'
        deleteBtn.onclick = function (itemName) {
            return function () { deleteMenuItem(itemName) }
        }(name)
        actionsCell.appendChild(deleteBtn)

        body.appendChild(row)

        var option = document.createElement('option')
        option.value = name
        option.textContent = name
        foodSelect.appendChild(option)
    }
}

async function editMenuItem(name, currentPrice) {
    var newPrice = prompt('New price for ' + name + ':', currentPrice)
    if (newPrice === null) return

    var response = await authFetch('/admin/menu/' + encodeURIComponent(name), {
        method: 'PUT',
        body: JSON.stringify({ price: Number(newPrice) })
    })
    if (!response) return
    var data = await response.json()
    if (!response.ok) {
        showMessage(data.error, true)
        return
    }
    showMessage('Item updated', false)
    loadMenu()
}

async function deleteMenuItem(name) {
    if (!confirm('Delete ' + name + '?')) return

    var response = await authFetch('/admin/menu/' + encodeURIComponent(name), { method: 'DELETE' })
    if (!response) return
    var data = await response.json()
    if (!response.ok) {
        showMessage(data.error, true)
        return
    }
    showMessage('Item deleted', false)
    loadMenu()
}

async function addMenuItem() {
    var name = document.getElementById('new-item-name').value
    var price = Number(document.getElementById('new-item-price').value)
    var description = document.getElementById('new-item-desc').value
    var image = document.getElementById('new-item-image').value

    var response = await authFetch('/admin/menu', {
        method: 'POST',
        body: JSON.stringify({ name: name, price: price, description: description, image: image })
    })
    if (!response) return
    var data = await response.json()
    if (!response.ok) {
        showMessage(data.error, true)
        return
    }
    showMessage('Item added', false)
    document.getElementById('new-item-name').value = ''
    document.getElementById('new-item-price').value = ''
    document.getElementById('new-item-desc').value = ''
    document.getElementById('new-item-image').value = ''
    loadMenu()
}

document.getElementById('logout-btn').addEventListener('click', function () {
    localStorage.removeItem('gebeta_admin_token')
    window.location.href = '/admin/login-page'
})

document.getElementById('add-order-btn').addEventListener('click', addOrder)
document.getElementById('add-item-btn').addEventListener('click', addMenuItem)

loadAdminInfo()
loadOrders()
loadMenu()
