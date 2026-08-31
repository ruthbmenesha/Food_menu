from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from datetime import datetime, timedelta
import json
import jwt

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///orders.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = 'gebeta-dev-secret-change-this-in-production'
app.config['JWT_EXPIRY_HOURS'] = 2

db = SQLAlchemy(app)
app.jinja_env.filters['from_json'] = json.loads


class Admin(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Order(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    customer = db.Column(db.String(100), nullable=False, default='Guest')
    items = db.Column(db.Text, nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    total_price = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(20), default='Pending')

    def to_dict(self):
        return {
            'id': self.id,
            'customer': self.customer,
            'items': json.loads(self.items),
            'quantity': self.quantity,
            'total_price': self.total_price,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S'),
            'status': self.status
        }


with app.app_context():
    db.create_all()

    if Admin.query.first() is None:
        default_admin = Admin(username='admin')
        default_admin.set_password('admin123')
        db.session.add(default_admin)
        db.session.commit()
        print('Created default admin account -> username: admin | password: admin123')


def load_menu():
    with open('menu.json', 'r') as f:
        return json.load(f)


def save_menu(menu):
    with open('menu.json', 'w') as f:
        json.dump(menu, f, indent=2)


def create_token(admin):
    payload = {
        'admin_id': admin.id,
        'role': 'admin',
        'iat': datetime.utcnow(),
        'exp': datetime.utcnow() + timedelta(hours=app.config['JWT_EXPIRY_HOURS'])
    }
    token = jwt.encode(payload, app.config['SECRET_KEY'], algorithm='HS256')
    if isinstance(token, bytes):
        token = token.decode('utf-8')
    return token


def admin_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get('Authorization', '')

        if not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Missing or malformed token'}), 401

        token = auth_header.split(' ', 1)[1]

        try:
            payload = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'error': 'Invalid token'}), 401

        if payload.get('role') != 'admin':
            return jsonify({'error': 'Admin permission required'}), 403

        admin = Admin.query.get(payload.get('admin_id'))
        if not admin:
            return jsonify({'error': 'Invalid token'}), 401

        return f(admin, *args, **kwargs)
    return wrapper


@app.route('/')
def home():
    return render_template('index.html')


@app.route('/admin/login-page')
def admin_login_page():
    return render_template('admin_login.html')


@app.route('/admin/dashboard')
def admin_dashboard_page():
    return render_template('admin_dashboard.html')


@app.route('/menu', methods=['GET'])
def menu():
    return jsonify(load_menu())


@app.route('/order', methods=['POST'])
def place_order():
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Order must contain at least one item.'}), 400

    menu = load_menu()
    order_items = []
    total = 0
    total_qty = 0

    for item in data:
        name = item.get('name')
        qty = item.get('quantity')

        if name not in menu:
            return jsonify({'error': 'Unknown item: ' + str(name)}), 400

        price = menu[name]['price']
        subtotal = price * qty
        total += subtotal
        total_qty += qty

        order_items.append({
            'name': name,
            'quantity': qty,
            'price': price,
            'subtotal': subtotal
        })

    new_order = Order(
        customer='Guest',
        items=json.dumps(order_items),
        quantity=total_qty,
        total_price=total,
        status='Pending'
    )
    db.session.add(new_order)
    db.session.commit()

    return jsonify({'message': 'Order saved!', 'order': new_order.to_dict()}), 201


@app.route('/order/<int:order_id>', methods=['GET'])
def get_order(order_id):
    order = Order.query.get(order_id)
    if not order:
        return jsonify({'error': 'Order not found'}), 404
    return jsonify(order.to_dict())


@app.route('/admin/login', methods=['POST'])
def admin_login():
    data = request.get_json()

    if not data or not data.get('username') or not data.get('password'):
        return jsonify({'error': 'Username and password are required'}), 400

    admin = Admin.query.filter_by(username=data.get('username')).first()

    if not admin or not admin.check_password(data.get('password')):
        return jsonify({'error': 'Invalid username or password'}), 401

    token = create_token(admin)
    return jsonify({
        'message': 'Login successful',
        'token': token,
        'admin': {'id': admin.id, 'username': admin.username}
    }), 200


@app.route('/admin/me', methods=['GET'])
@admin_required
def admin_me(current_admin):
    return jsonify({'id': current_admin.id, 'username': current_admin.username})


@app.route('/admin/orders', methods=['GET'])
@admin_required
def admin_get_orders(current_admin):
    all_orders = Order.query.order_by(Order.created_at.desc()).all()
    return jsonify([o.to_dict() for o in all_orders])


@app.route('/admin/orders', methods=['POST'])
@admin_required
def admin_add_order(current_admin):
    data = request.get_json()

    if not data or not data.get('items'):
        return jsonify({'error': 'Order must contain at least one item.'}), 400

    menu = load_menu()
    order_items = []
    total = 0
    total_qty = 0

    for item in data.get('items'):
        name = item.get('name')
        qty = item.get('quantity')

        if name not in menu:
            return jsonify({'error': 'Unknown item: ' + str(name)}), 400

        price = menu[name]['price']
        subtotal = price * qty
        total += subtotal
        total_qty += qty

        order_items.append({
            'name': name,
            'quantity': qty,
            'price': price,
            'subtotal': subtotal
        })

    new_order = Order(
        customer=data.get('customer') or 'Guest',
        items=json.dumps(order_items),
        quantity=total_qty,
        total_price=total,
        status='Pending'
    )
    db.session.add(new_order)
    db.session.commit()

    return jsonify({'message': 'Order created', 'order': new_order.to_dict()}), 201


@app.route('/admin/orders/<int:order_id>', methods=['PUT'])
@admin_required
def admin_update_order(current_admin, order_id):
    order = Order.query.get(order_id)
    if not order:
        return jsonify({'error': 'Order not found'}), 404

    data = request.get_json() or {}

    if 'status' in data:
        order.status = data['status']
    if 'customer' in data:
        order.customer = data['customer']

    db.session.commit()
    return jsonify({'message': 'Order updated', 'order': order.to_dict()})


@app.route('/admin/orders/<int:order_id>', methods=['DELETE'])
@admin_required
def admin_delete_order(current_admin, order_id):
    order = Order.query.get(order_id)
    if not order:
        return jsonify({'error': 'Order not found'}), 404

    db.session.delete(order)
    db.session.commit()
    return jsonify({'message': 'Order deleted'})


@app.route('/admin/menu', methods=['POST'])
@admin_required
def admin_add_menu_item(current_admin):
    data = request.get_json()

    if not data or not data.get('name'):
        return jsonify({'error': 'Item name is required'}), 400

    menu = load_menu()
    name = data.get('name')

    if name in menu:
        return jsonify({'error': 'That item already exists'}), 400

    menu[name] = {
        'description': data.get('description', ''),
        'price': data.get('price', 0),
        'image': data.get('image', '')
    }
    save_menu(menu)

    return jsonify({'message': 'Item added', 'menu': menu}), 201


@app.route('/admin/menu/<string:name>', methods=['PUT'])
@admin_required
def admin_update_menu_item(current_admin, name):
    data = request.get_json() or {}
    menu = load_menu()

    if name not in menu:
        return jsonify({'error': 'Item not found'}), 404

    if 'description' in data:
        menu[name]['description'] = data['description']
    if 'price' in data:
        menu[name]['price'] = data['price']
    if 'image' in data:
        menu[name]['image'] = data['image']

    save_menu(menu)
    return jsonify({'message': 'Item updated', 'menu': menu})


@app.route('/admin/menu/<string:name>', methods=['DELETE'])
@admin_required
def admin_delete_menu_item(current_admin, name):
    menu = load_menu()

    if name not in menu:
        return jsonify({'error': 'Item not found'}), 404

    del menu[name]
    save_menu(menu)
    return jsonify({'message': 'Item deleted', 'menu': menu})


if __name__ == "__main__":
    app.run(debug=True)
