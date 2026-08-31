var orderCount = 0
var TotalPrice = 0
var orderItems = {}

function updateSummary() {
    document.getElementById('order-count').innerText = 'Orders: ' + orderCount
    document.getElementById('order-total').innerText = 'Total: ' + TotalPrice + ' birr'

    var itemsEl = document.getElementById('order-items')
    itemsEl.innerHTML = ''

    var hasItems = false
    for (var itemName in orderItems) {
        var itemLine = document.createElement('p')
        itemLine.innerText = orderItems[itemName] + ' x ' + itemName
        itemsEl.appendChild(itemLine)
        hasItems = true
    }

    if (!hasItems) {
        itemsEl.innerText = 'No items yet'
    }
}

function handleOrderClick(event) {
    var target = event.target
    var card = target.parentNode
    var foodName = card.getElementsByClassName('food-card')[0].innerText
    var priceText = card.getElementsByClassName('price')[0].innerText
    var price = Number(priceText.replace(/[^0-9]/g, ''))

    orderCount = orderCount + 1
    TotalPrice = TotalPrice + price

    if (foodName in orderItems) {
        orderItems[foodName] = orderItems[foodName] + 1
    } else {
        orderItems[foodName] = 1
    }

    updateSummary()
    alert('Order added succesfully.')
}

function showCurrentOrder(order) {
    var card = document.getElementsByClassName('orders-card')[0]
    card.innerHTML = ''

    var h3 = document.createElement('h3')
    h3.textContent = 'Your Order (ID: ' + order.id + ')'
    card.appendChild(h3)

    for (var i = 0; i < order.items.length; i++) {
        var item = order.items[i]
        var p = document.createElement('p')
        p.textContent = item.quantity + ' x ' + item.name + ' - ' + item.subtotal + ' birr'
        card.appendChild(p)
    }

    var totalP = document.createElement('p')
    totalP.textContent = 'Total: ' + order.total_price + ' birr'
    card.appendChild(totalP)

    var noteP = document.createElement('p')
    noteP.style.fontSize = '12px'
    noteP.style.color = '#888'
    noteP.textContent = 'Save this order ID to track your order later.'
    card.appendChild(noteP)
}

async function trackOrder() {
    var id = document.getElementById('track-order-id').value.trim()
    var resultEl = document.getElementById('track-result')

    if (!id) {
        resultEl.innerHTML = '<p style="color:#c0392b;">Please enter an order ID.</p>'
        return
    }

    var response = await fetch('/order/' + id)
    var data = await response.json()

    if (!response.ok) {
        resultEl.innerHTML = '<p style="color:#c0392b;">' + (data.error || 'Order not found') + '</p>'
        return
    }

    var itemsText = data.items.map(function (it) {
        return it.quantity + ' x ' + it.name
    }).join(', ')

    resultEl.innerHTML =
        '<p><b>Status:</b> ' + data.status + '</p>' +
        '<p><b>Items:</b> ' + itemsText + '</p>' +
        '<p><b>Total:</b> ' + data.total_price + ' birr</p>' +
        '<p><b>Placed:</b> ' + data.created_at + '</p>'
}

async function confirmOrder() {
    if (orderCount === 0) {
        alert("You haven't ordered anything yet.")
        return
    }

    var orders = []
    for (var name in orderItems) {
        orders.push({ 'name': name, 'quantity': orderItems[name] })
    }

    var response = await fetch('/order', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: JSON.stringify(orders)
    })

    var data = await response.json()

    if (!response.ok) {
        alert('Order failed: ' + (data.error || 'something went wrong'))
        return
    }

    alert('Your Order has been sent! Total: ' + data.order.total_price + ' birr')

    showCurrentOrder(data.order)

    orderCount = 0
    TotalPrice = 0
    orderItems = {}
    updateSummary()
}

function updateTime() {
    var timeEl = document.getElementById('current-time')
    var now = new Date()
    timeEl.innerText = now.toString().slice(0, 24)
}

function searchfood() {
    var input = document.getElementById('myInput')
    var lower = input.value.toLowerCase()
    var cards = document.getElementsByClassName('food')
    for (var i = 0; i < cards.length; i++) {
        var titleEl = cards[i].getElementsByClassName('food-card')[0]
        var title = titleEl.innerText.toLowerCase()
        cards[i].style.display = title.indexOf(lower) !== -1 ? '' : 'none'
    }
}

async function start() {
    updateTime()
    setInterval(updateTime, 1000)

    var menuContainer = document.querySelector('.menu-container')
    if (!menuContainer) {
        return
    }

    menuContainer.innerHTML = ''

    try {
        var response = await fetch('/menu')
        var menuData = await response.json()

        for (var title in menuData) {
            var item = menuData[title]
            var card = document.createElement('div')
            card.className = 'food'
            card.innerHTML = [
                '<img src="' + item.image + '" alt="' + title + '">',
                '<h3 class="food-card">' + title + '</h3>',
                '<p>' + item.description + '</p>',
                '<p class="price">' + item.price + ' birr</p>',
                '<button class="order-button" onclick="handleOrderClick(event)">Add to Order</button>'
            ].join('')
            menuContainer.appendChild(card)
        }
    } catch (error) {
        menuContainer.innerHTML = '<p>Unable to load menu right now.</p>'
    }
}

window.addEventListener('DOMContentLoaded', start)
