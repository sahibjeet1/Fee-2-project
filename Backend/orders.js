document.addEventListener('DOMContentLoaded', () => {
    const ordersMessage = document.getElementById('orders-message');
    const ordersList = document.getElementById('orders-list');
    const currency = new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    });

    function renderOrders(orders) {
        ordersList.replaceChildren();
        if (orders.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'empty-state';
            empty.textContent = 'No orders have been placed yet.';
            ordersList.appendChild(empty);
            return;
        }

        orders.forEach(order => {
            const card = document.createElement('article');
            card.className = 'order-card';

            const meta = document.createElement('div');
            meta.className = 'order-meta';
            const reference = document.createElement('span');
            reference.textContent = `Order ${order._id}`;
            const date = document.createElement('time');
            date.dateTime = order.createdAt;
            date.textContent = new Date(order.createdAt).toLocaleString();
            meta.append(reference, date);

            const heading = document.createElement('h2');
            heading.textContent = `Status: ${order.status}`;
            const items = document.createElement('div');
            items.className = 'order-items';
            order.items.forEach(item => {
                const row = document.createElement('div');
                row.className = 'order-item';
                const description = document.createElement('span');
                description.textContent = `${item.name} × ${item.quantity}`;
                const amount = document.createElement('span');
                amount.textContent = currency.format(item.price * item.quantity);
                row.append(description, amount);
                items.appendChild(row);
            });

            const total = document.createElement('div');
            total.className = 'order-total';
            const totalLabel = document.createElement('span');
            totalLabel.textContent = 'Total';
            const totalAmount = document.createElement('span');
            totalAmount.textContent = currency.format(order.total);
            total.append(totalLabel, totalAmount);
            card.append(meta, heading, items, total);
            ordersList.appendChild(card);
        });
    }

    async function loadOrders() {
        ordersMessage.textContent = '';
        const response = await fetch('/api/orders');
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || 'Orders could not be loaded.');
        }
        renderOrders(result.orders);
    }

    document.getElementById('refresh-orders').addEventListener('click', async () => {
        try {
            await loadOrders();
        } catch (error) {
            console.error('Unable to load orders.', error);
            ordersMessage.textContent = error instanceof Error ? error.message : 'Orders could not be loaded.';
        }
    });

    loadOrders().catch(error => {
        console.error('Unable to load orders.', error);
        ordersMessage.textContent = error instanceof Error ? error.message : 'Orders could not be loaded.';
    });
});
