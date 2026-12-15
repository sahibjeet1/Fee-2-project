document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('cart-toggle');
    const panel = document.getElementById('cart-panel');
    const backdrop = document.getElementById('cart-backdrop');
    const itemsContainer = document.getElementById('cart-items');
    const countElement = document.getElementById('cart-count');
    const totalElement = document.getElementById('cart-total');
    const orderButton = document.getElementById('cart-order');
    const notification = document.getElementById('cart-notification');
    const storageKey = 'amouraCart';
    let cart = [];
    let isSubmittingOrder = false;
    let notificationTimeout;

    try {
        const savedCart = JSON.parse(localStorage.getItem(storageKey) || '[]');
        if (Array.isArray(savedCart)) {
            cart = savedCart.filter(item =>
                item &&
                typeof item.name === 'string' &&
                typeof item.price === 'number' &&
                typeof item.priceLabel === 'string' &&
                Number.isInteger(item.quantity) &&
                item.quantity > 0
            );
        }
    } catch (error) {
        console.error('Unable to load the saved cart.', error);
    }

    function saveCart() {
        try {
            localStorage.setItem(storageKey, JSON.stringify(cart));
        } catch (error) {
            console.error('Unable to save the cart.', error);
            showNotification('Cart could not be saved in this browser.');
        }
    }

    function setCartOpen(isOpen) {
        panel.classList.toggle('is-open', isOpen);
        panel.setAttribute('aria-hidden', String(!isOpen));
        toggle.setAttribute('aria-expanded', String(isOpen));
        backdrop.hidden = !isOpen;
    }

    function showNotification(message) {
        notification.textContent = message;
        notification.classList.add('show');
        clearTimeout(notificationTimeout);
        notificationTimeout = setTimeout(() => notification.classList.remove('show'), 2500);
    }

    function renderCart() {
        itemsContainer.replaceChildren();
        let totalQuantity = 0;
        let totalPrice = 0;

        cart.forEach(item => {
            totalQuantity += item.quantity;
            totalPrice += item.price * item.quantity;

            const row = document.createElement('div');
            row.className = 'cart-item';
            const details = document.createElement('div');
            const name = document.createElement('strong');
            name.textContent = item.name;
            const quantity = document.createElement('span');
            quantity.textContent = `Qty ${item.quantity}`;
            details.append(name, quantity);

            const price = document.createElement('span');
            price.textContent = `${item.priceLabel} × ${item.quantity}`;
            const remove = document.createElement('button');
            remove.className = 'cart-remove';
            remove.type = 'button';
            remove.textContent = 'Remove';
            remove.setAttribute('aria-label', `Remove ${item.name} from cart`);
            remove.addEventListener('click', () => {
                cart = cart.filter(cartItem => cartItem.name !== item.name);
                saveCart();
                renderCart();
            });

            row.append(details, price, remove);
            itemsContainer.appendChild(row);
        });

        countElement.textContent = String(totalQuantity);
        totalElement.textContent = `₹${totalPrice}`;
        orderButton.disabled = cart.length === 0 || isSubmittingOrder;
        if (cart.length === 0) {
            const emptyMessage = document.createElement('p');
            emptyMessage.className = 'cart-empty';
            emptyMessage.textContent = 'Your cart is empty.';
            itemsContainer.appendChild(emptyMessage);
        }
    }

    document.querySelectorAll('.add-to-cart').forEach(button => {
        button.addEventListener('click', () => {
            const card = button.closest('.menu-card, .menu-item');
            const heading = card && card.querySelector('h2, h3');
            const priceElement = card && card.querySelector('.price, .menu-item > span');
            const name = heading ? heading.cloneNode(true) : null;
            if (name) {
                const nestedPrice = name.querySelector('.price');
                if (nestedPrice) nestedPrice.remove();
            }
            const itemName = name ? name.textContent.trim() : '';
            const priceLabel = priceElement ? priceElement.textContent.trim() : '';
            const price = Number(priceLabel.replace(/[^\d.]/g, ''));

            if (!itemName || !priceLabel || !Number.isFinite(price)) {
                console.error('Could not add this item because its name or price is missing.');
                showNotification('This item could not be added.');
                return;
            }

            const existingItem = cart.find(item => item.name === itemName);
            if (existingItem) {
                existingItem.quantity += 1;
            } else {
                cart.push({ name: itemName, price, priceLabel, quantity: 1 });
            }

            saveCart();
            renderCart();
            showNotification(`${itemName} added to cart!`);
        });
    });

    toggle.addEventListener('click', () => setCartOpen(!panel.classList.contains('is-open')));
    document.getElementById('cart-close').addEventListener('click', () => setCartOpen(false));
    backdrop.addEventListener('click', () => setCartOpen(false));
    document.getElementById('cart-clear').addEventListener('click', () => {
        cart = [];
        saveCart();
        renderCart();
    });
    orderButton.addEventListener('click', async () => {
        if (cart.length === 0) return;

        const submittedItems = cart.map(item => ({ ...item }));
        isSubmittingOrder = true;
        renderCart();
        try {
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    items: submittedItems.map(item => ({ name: item.name, quantity: item.quantity }))
                })
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'The order could not be placed.');
            }

            cart = cart.map(item => {
                const submittedItem = submittedItems.find(submitted => submitted.name === item.name);
                return {
                    ...item,
                    quantity: item.quantity - (submittedItem ? submittedItem.quantity : 0)
                };
            }).filter(item => item.quantity > 0);
            saveCart();
            renderCart();
            setCartOpen(false);
            showNotification('Order placed');
        } catch (error) {
            console.error('Unable to place the order.', error);
            showNotification(error instanceof Error ? error.message : 'The order could not be placed.');
        } finally {
            isSubmittingOrder = false;
            renderCart();
        }
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') setCartOpen(false);
    });

    renderCart();
});
