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
    var foodName =  card.getElementsByClassName('food-card')[0].innerText 
    var priceText = card.getElementsByClassName('price')[0].innerText
    var price = Number(priceText.replace(/[^0-9]/g, ''))

    orderCount = orderCount + 1
    TotalPrice = TotalPrice + price

    if (foodName in orderItems) {
        orderItems[foodName] = orderItems[foodName] + 1
    } 
    else {
        orderItems[foodName] = 1
    }
     updateSummary();
    alert('Order added succesfully.');
    
}
async function confirmOrder(){

    if(orderCount !== 0){
        orders=[]
        for(order in orderItems){
            orders.push({'name': order ,'quantity': orderItems[order]})
        }
        response = await fetch('http://127.0.0.1:5000/order', {
            method:'POST',
            headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
},
            body:JSON.stringify(orders)
        })
        if(response.ok){
            alert("Your Order has been sent.");
            orderCount =0;
            TotalPrice =0;
            orderItems = {};
            updateSummary();
            response = await fetch('http://127.0.0.1:5000/orders')
            if(response.ok){
                data= await response.json()
                card = document.getElementsByClassName('orders-card')[0]
                card.innerHTML = ''
                h3 = document.createElement('h3')
                h3.textContent = 'Your Orders'
                card.appendChild(h3)
                for (order in data){
                    p = document.createElement('p')
                    p.textContent = order+" x "+data[order]
                    card.appendChild(p)
                }
            }
            else{
                alert('something went wrong')
            }
        }
        else {
            alert("something went wrong");
        }
    }
    else{
        alert("You haven't ordered anything yet.")
    }
}

function updateTime() {
    var timeEl = document.getElementById('current-time')
    var now = new Date()
    timeEl.innerText = now.toString().slice(0,24)
}

function searchfood() {
    var input = document.getElementById('myInput')
    var lower = input.value.toLowerCase()
    var cards = document.getElementsByClassName('food')
    for (var i = 0; i < cards.length; i++) {
        var titleEl = cards[i].getElementsByClassName('food-card')[0]
        var title = titleEl.innerText.toLowerCase()
        cards[i].style.display = title.indexOf(lower) !==-1 ? '' : 'none'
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

    var url = 'http://127.0.0.1:5000/menu'

    try {
        var response = await fetch(url)
    
        var menuData = await response.json()

        for (var title in menuData) {
            var item = menuData[title]
            var imageSrc = item.image
            var card = document.createElement('div')
            card.className = 'food'
            card.innerHTML = [
                '<img src="' + imageSrc + '" alt="' + title + '">',
                '<h3 class="food-card">' + title + '</h3>',
                '<p>' + item.description + '</p>',
                '<p class="price">' + item.price+ ' birr</p>',
                '<button class="order-button" onclick="handleOrderClick(event)">Add to Order</button>'
            ].join('')
            menuContainer.appendChild(card)
        }
    } catch (error) {
        menuContainer.innerHTML = '<p>Unable to load menu right now.</p>'
    }
}
window.addEventListener('DOMContentLoaded', start);