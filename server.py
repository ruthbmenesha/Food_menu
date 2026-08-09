from flask import Flask, render_template, request, jsonify
import json
app = Flask(__name__)

@app.route('/')
def home():
    return render_template('index.html')
@app.route('/order', methods=['POST'])
def order():
    data = request.get_json()
    orders={}
    for order in data:
        orders[order.get('name')]=order.get('quantity')
    with open('orders.json','w') as f:
        json.dump(orders,f, indent=4)
    return 'order has been saved!'
@app.route('/menu', methods=['GET'])
def menu():
    with open('menu.json','r') as f:
        menu=json.load(f)
    return jsonify(menu)
@app.route('/orders', methods=['GET'])
def orders():
    with open('orders.json', 'r') as f:
        content = json.load(f)
    return jsonify(content)
if __name__=="__main__":
    app.run(debug=True)