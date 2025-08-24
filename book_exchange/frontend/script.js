const API_BASE = 'http://localhost:8080/api';
let currentUser = null;
let authToken = localStorage.getItem('token');

// DOM elements
const pages = {
    home: document.getElementById('homePage'),
    auth: document.getElementById('authPage'),
    sell: document.getElementById('sellPage'),
    myBooks: document.getElementById('myBooksPage'),
    wishlist: document.getElementById('wishlistPage'),
    exchangeRequests: document.getElementById('exchangeRequestsPage'),
    orders: document.getElementById('ordersPage'),
    profile: document.getElementById('profilePage')
};

const navBtns = {
    home: document.getElementById('homeBtn'),
    sell: document.getElementById('sellBtn'),
    myBooks: document.getElementById('myBooksBtn'),
    wishlist: document.getElementById('wishlistBtn'),
    exchangeRequests: document.getElementById('exchangeRequestsBtn'),
    orders: document.getElementById('ordersBtn'),
    profile: document.getElementById('profileBtn'),
    login: document.getElementById('loginBtn'),
    logout: document.getElementById('logoutBtn')
};

let wishlist = [];
let receivedRequests = [];
let sentRequests = [];

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    console.log('=== APP INITIALIZATION ===');
    console.log('Auth token:', authToken);
    
    if (authToken) {
        currentUser = JSON.parse(localStorage.getItem('user'));
        console.log('Current user:', currentUser);
        updateAuthUI();
        await loadWishlistIds(); // Load wishlist first
    }
    
    console.log('Loading books...');
    loadBooks();
    setupEventListeners();
    console.log('App initialized successfully');
});

function setupEventListeners() {
    // Navigation
    navBtns.home.addEventListener('click', () => showPage('home'));
    navBtns.sell.addEventListener('click', () => showPage('sell'));
    navBtns.myBooks.addEventListener('click', () => showPage('myBooks'));
    navBtns.wishlist.addEventListener('click', () => showPage('wishlist'));
    navBtns.exchangeRequests.addEventListener('click', () => showPage('exchangeRequests'));
    navBtns.orders.addEventListener('click', () => showPage('orders'));
    navBtns.profile.addEventListener('click', () => showPage('profile'));
    navBtns.login.addEventListener('click', () => showPage('auth'));
    navBtns.logout.addEventListener('click', logout);

    // Auth tabs
    document.getElementById('loginTab').addEventListener('click', () => showAuthForm('login'));
    document.getElementById('registerTab').addEventListener('click', () => showAuthForm('register'));

    // Forms
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
    document.getElementById('sellForm').addEventListener('submit', handleSellBook);

    // Modal close handlers
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) modal.style.display = 'none';
        });
    });
    
    // Close modals when clicking outside
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });
}

function showPage(pageName) {
    Object.values(pages).forEach(page => page.classList.remove('active'));
    Object.values(navBtns).forEach(btn => btn.classList.remove('active'));
    
    pages[pageName].classList.add('active');
    navBtns[pageName]?.classList.add('active');

    if (pageName === 'myBooks') loadMyBooks();
    if (pageName === 'wishlist') loadWishlist();
    if (pageName === 'exchangeRequests') {
        // Load received requests by default (active tab)
        loadReceivedRequests();
        // Load sent requests to update count without displaying
        loadSentRequestsCount();
    }
    if (pageName === 'orders') loadOrders();
    if (pageName === 'profile') loadProfile();
    
    // Reload wishlist IDs when switching pages to update heart icons
    if (authToken && pageName === 'home') {
        loadWishlistIds().then(() => {
            // Update heart icons after loading wishlist
            document.querySelectorAll('.wishlist-heart').forEach(heart => {
                const bookId = parseInt(heart.getAttribute('onclick').match(/\d+/)[0]);
                const heartIcon = heart.querySelector('i');
                if (wishlist.includes(bookId)) {
                    heart.classList.add('active');
                    heartIcon.className = 'fas fa-heart';
                } else {
                    heart.classList.remove('active');
                    heartIcon.className = 'far fa-heart';
                }
            });
        });
    }
}

function showAuthForm(formType) {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const loginTab = document.getElementById('loginTab');
    const registerTab = document.getElementById('registerTab');

    if (formType === 'login') {
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
    } else {
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = e.target.querySelector('input[type="email"]').value.trim();
    const password = e.target.querySelector('input[type="password"]').value;

    if (!email || !password) {
        alert('Please enter both email and password');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/login`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const responseText = await response.text();
        console.log('Response status:', response.status);
        console.log('Response text:', responseText);

        if (!response.ok) {
            let errorMessage = `HTTP ${response.status}`;
            try {
                const errorData = JSON.parse(responseText);
                errorMessage = errorData.error || errorMessage;
            } catch (e) {
                errorMessage = responseText || errorMessage;
            }
            throw new Error(errorMessage);
        }

        let data;
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            throw new Error('Server returned invalid JSON');
        }
        
        if (data.token && data.user) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('token', authToken);
            localStorage.setItem('user', JSON.stringify(currentUser));
            updateAuthUI();
            showPage('home');
            loadWishlistIds(); // Load wishlist for heart icons
            loadBooks(); // Reload books to show proper buttons
            alert('Login successful!');
        } else {
            throw new Error('Invalid response format');
        }
    } catch (error) {
        console.error('Login error:', error);
        if (error.name === 'TypeError') {
            alert('Cannot connect to server. Make sure the backend is running on port 8080.');
        } else {
            alert(error.message || 'Login failed');
        }
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const formData = new FormData();
    
    const profilePictureFile = e.target.querySelector('input[name="profilePicture"]').files[0];
    const username = e.target.querySelector('input[name="username"]').value.trim();
    const email = e.target.querySelector('input[name="email"]').value.trim();
    const password = e.target.querySelector('input[name="password"]').value;

    if (!username || !email || !password) {
        alert('Please fill in all required fields');
        return;
    }
    
    formData.append('username', username);
    formData.append('email', email);
    formData.append('password', password);
    if (profilePictureFile) {
        formData.append('profilePicture', profilePictureFile);
    }

    try {
        const response = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();
        
        if (response.ok) {
            alert('Registration successful! Please login.');
            e.target.reset();
            showAuthForm('login');
        } else {
            throw new Error(data.error || 'Registration failed');
        }
    } catch (error) {
        console.error('Registration error:', error);
        if (error.message.includes('fetch')) {
            alert('Cannot connect to server. Make sure the backend is running.');
        } else {
            alert(error.message || 'Registration failed');
        }
    }
}

async function handleSellBook(e) {
    e.preventDefault();
    if (!authToken) {
        alert('Please login first');
        showPage('auth');
        return;
    }

    const formData = new FormData();
    const title = e.target.querySelector('input[name="title"]').value;
    const author = e.target.querySelector('input[name="author"]').value;
    const price = e.target.querySelector('input[name="price"]').value;
    const condition = e.target.querySelector('select[name="condition"]').value;
    const description = e.target.querySelector('textarea[name="description"]').value;
    const imageFile = e.target.querySelector('input[name="image"]').files[0];
    const listingType = e.target.querySelector('input[name="listingType"]:checked').value;

    if (!title || !author || !condition) {
        alert('Please fill in all required fields');
        return;
    }
    
    if (listingType === 'sale' && (!price || parseFloat(price) <= 0)) {
        alert('Please enter a valid price for sale listings');
        return;
    }
    
    if (imageFile && imageFile.size > 5 * 1024 * 1024) {
        alert('Image file must be less than 5MB');
        return;
    }
    
    formData.append('title', title);
    formData.append('author', author);
    formData.append('isbn', '');
    formData.append('price', listingType === 'exchange' ? '0' : (price || '0'));
    formData.append('condition', condition);
    formData.append('description', description || '');
    formData.append('listingType', listingType);
    if (imageFile) formData.append('image', imageFile);

    try {
        console.log('Submitting book:', { title, author, price, condition, description });
        
        const response = await fetch(`${API_BASE}/books`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` },
            body: formData
        });

        const responseText = await response.text();
        console.log('Response:', responseText);

        let data;
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            throw new Error('Invalid server response');
        }

        if (response.ok) {
            alert('Book listed successfully! 📚');
            e.target.reset();
            showPage('home');
            loadBooks();
        } else {
            const errorData = JSON.parse(responseText);
            throw new Error(errorData.error || 'Failed to list book');
        }
    } catch (error) {
        console.error('Sell book error:', error);
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            alert('Cannot connect to server. Please start the backend first.');
        } else {
            alert(error.message || 'Failed to list book');
        }
    }
}

async function loadBooks() {
    console.log('=== LOADING BOOKS ===');
    const booksGrid = document.getElementById('booksGrid');
    
    try {
        console.log('Fetching from:', `${API_BASE}/books`);
        const response = await fetch(`${API_BASE}/books`);
        console.log('Response status:', response.status);
        
        const responseText = await response.text();
        console.log('Response text:', responseText);
        
        if (!response.ok) {
            console.error('Failed to load books:', response.status, responseText);
            booksGrid.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #ff6b6b;">
                    <i class="fas fa-exclamation-triangle" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                    <h3>Cannot Connect to Server</h3>
                    <p>Please make sure the backend is running on port 8080</p>
                    <button onclick="loadBooks()" style="background: #3498db; color: white; border: none; padding: 0.8rem 1.5rem; border-radius: 5px; cursor: pointer; margin-top: 1rem;">
                        <i class="fas fa-refresh"></i> Retry
                    </button>
                </div>
            `;
            return;
        }
        
        let books;
        try {
            books = JSON.parse(responseText);
            console.log('Parsed books:', books);
            console.log('Number of books:', books.length);
        } catch (e) {
            console.error('Invalid JSON response:', responseText);
            booksGrid.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #ff6b6b;">
                    <i class="fas fa-exclamation-triangle" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                    <h3>Server Error</h3>
                    <p>Invalid response from server</p>
                </div>
            `;
            return;
        }
        
        if (books.length === 0) {
            booksGrid.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #bdc3c7;">
                    <i class="fas fa-book" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                    <h3>No Books Available</h3>
                    <p>Be the first to list a book!</p>
                </div>
            `;
            return;
        }
        
        displayBooks(books, 'booksGrid');
        console.log('Books displayed successfully');
        console.log('Current wishlist:', wishlist);
    } catch (error) {
        console.error('Failed to load books:', error);
        booksGrid.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: #ff6b6b;">
                <i class="fas fa-wifi" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                <h3>Connection Error</h3>
                <p>Cannot connect to the server. Please check if the backend is running.</p>
                <button onclick="loadBooks()" style="background: #3498db; color: white; border: none; padding: 0.8rem 1.5rem; border-radius: 5px; cursor: pointer; margin-top: 1rem;">
                    <i class="fas fa-refresh"></i> Retry
                </button>
                </div>
        `;
    }
}

async function loadMyBooks() {
    if (!authToken) return;
    
    try {
        const response = await fetch(`${API_BASE}/my-books`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const books = await response.json();
        displayBooks(books, 'myBooksGrid');
    } catch (error) {
        console.error('Failed to load my books');
    }
}

function displayBooks(books, containerId) {
    const container = document.getElementById(containerId);
    container.innerHTML = books.map(book => {
        const listingType = (book.listingType || 'SALE').toLowerCase();
        const typeClass = listingType === 'exchange' ? 'exchange-listing' : 'sale-listing';
        const typeIcon = listingType === 'exchange' ? 'fas fa-exchange-alt' : 'fas fa-coins';
        const typeText = listingType === 'exchange' ? 'For Exchange' : `<span style="font-size: 1.2em; font-weight: bold;">৳</span>${book.price}`;
        
        return `
        <div class="book-card ${typeClass}" onclick="showBookDetails(${book.id})" style="cursor: pointer;">
            <div class="listing-badge"><i class="${typeIcon}"></i> ${listingType === 'exchange' ? 'Exchange' : 'Sale'}</div>
            ${book.image ? `<img src="http://localhost:8080/uploads/${book.image}" class="book-image" alt="${book.title}">` : `<div class="book-image" style="background: linear-gradient(45deg, #667eea, #764ba2); display: flex; align-items: center; justify-content: center; color: white; font-size: 3rem;"><i class="fas fa-book"></i></div>`}
            <div class="book-title">${book.title}</div>
            <div class="book-author"><i class="fas fa-user"></i> ${book.author}</div>
            <div class="book-price"><i class="${typeIcon}"></i> ${typeText}</div>
            <div class="book-condition"><i class="fas fa-star"></i> ${book.conditionType || book.condition_type}</div>
            ${book.seller ? `<div><i class="fas fa-store"></i> ${book.seller.username}</div>` : ''}
            <div class="book-actions" onclick="event.stopPropagation();">
                ${!authToken ? `
                    <button class="action-btn login-required" onclick="alert('Please login to interact with books'); showPage('auth');"><i class="fas fa-sign-in-alt"></i> Login Required</button>
                ` : currentUser && book.seller && book.seller.id !== currentUser.id ? `
                    <button class="wishlist-heart ${wishlist.includes(book.id) ? 'active' : ''}" onclick="toggleWishlist(${book.id})">
                        <i class="${wishlist.includes(book.id) ? 'fas' : 'far'} fa-heart"></i>
                    </button>
                    ${listingType === 'sale' ? `<button class="action-btn buy-btn" onclick="showPaymentModal(${book.id})"><i class="fas fa-shopping-cart"></i> Buy</button>` : ''}
                    <button class="action-btn exchange-btn" onclick="showExchangeModal(${book.id})"><i class="fas fa-exchange-alt"></i> Exchange</button>
                ` : currentUser && book.seller && book.seller.id === currentUser.id ? `
                    <span class="own-book-label"><i class="fas fa-user"></i> Your Book</span>
                    <button class="action-btn delete-btn" onclick="deleteBook(${book.id})"><i class="fas fa-trash"></i> Delete</button>
                ` : `
                    <button class="wishlist-heart ${wishlist.includes(book.id) ? 'active' : ''}" onclick="toggleWishlist(${book.id})">
                        <i class="${wishlist.includes(book.id) ? 'fas' : 'far'} fa-heart"></i>
                    </button>
                    ${listingType === 'sale' ? `<button class="action-btn buy-btn" onclick="showPaymentModal(${book.id})"><i class="fas fa-shopping-cart"></i> Buy</button>` : ''}
                    <button class="action-btn exchange-btn" onclick="showExchangeModal(${book.id})"><i class="fas fa-exchange-alt"></i> Exchange</button>
                `}
                <button class="action-btn review-btn" onclick="showReviewModal(${book.id})"><i class="fas fa-star"></i> Reviews</button>
            </div>
        </div>
        `;
    }).join('');
}

function showExchangeTab(tabType) {
    // Clear both containers first
    document.getElementById('receivedRequests').innerHTML = '';
    document.getElementById('sentRequests').innerHTML = '';
    
    // Update tab visibility
    document.querySelectorAll('.exchange-content').forEach(content => content.classList.remove('active'));
    document.querySelectorAll('.exchange-tabs .tab-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(tabType + 'Requests').classList.add('active');
    event.target.classList.add('active');
    
    // Load only the selected tab's data
    if (tabType === 'received') {
        loadReceivedRequests();
    } else {
        loadSentRequests();
    }
}

function updateExchangeTabCounts() {
    document.querySelector('.exchange-tabs .tab-btn:first-child').textContent = `Received (${receivedRequests.length})`;
    document.querySelector('.exchange-tabs .tab-btn:last-child').textContent = `Sent (${sentRequests.length})`;
}

async function loadReceivedRequests() {
    if (!authToken) return;
    
    try {
        const response = await fetch(`${API_BASE}/exchange-requests/received`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            receivedRequests = await response.json();
            updateExchangeTabCounts();
        }
    } catch (error) {
        console.error('Failed to load received requests:', error);
    }
    
    const container = document.getElementById('receivedRequests');
    if (receivedRequests.length === 0) {
        container.innerHTML = '<div class="exchange-empty"><i class="fas fa-inbox"></i><h3>No Received Requests</h3><p>You haven\'t received any exchange requests yet.</p></div>';
        return;
    }
    
    container.innerHTML = receivedRequests.map(request => `
        <div class="exchange-request" data-id="${request.id}">
            <div class="request-info">
                <h4><i class="fas fa-user"></i> Exchange Request from ${request.requester.username}</h4>
                <p><strong>They want:</strong> ${request.requestedBook.title}</p>
                <p><strong>They offer:</strong> ${request.offeredBook.title}</p>
                <p><strong>Message:</strong> "${request.message || 'No message'}"</p>
                <p><strong>Status:</strong> ${request.status}</p>
                <p><strong>Received:</strong> ${new Date(request.createdAt).toLocaleDateString()}</p>
            </div>
            <div class="request-actions">
                ${request.status === 'PENDING' ? `
                    <button class="accept-btn" onclick="acceptRequest(${request.id})"><i class="fas fa-check"></i> Accept</button>
                    <button class="decline-btn" onclick="declineRequest(${request.id})"><i class="fas fa-times"></i> Decline</button>
                ` : `<span class="status-${request.status.toLowerCase()}">${request.status}</span>`}
            </div>
        </div>
    `).join('');
}

async function loadSentRequestsCount() {
    if (!authToken) return;
    
    try {
        const response = await fetch(`${API_BASE}/exchange-requests/sent`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            sentRequests = await response.json();
            updateExchangeTabCounts();
        }
    } catch (error) {
        console.error('Failed to load sent requests count:', error);
    }
}

async function loadSentRequests() {
    if (!authToken) return;
    
    try {
        const response = await fetch(`${API_BASE}/exchange-requests/sent`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            sentRequests = await response.json();
            updateExchangeTabCounts();
        }
    } catch (error) {
        console.error('Failed to load sent requests:', error);
    }
    
    const container = document.getElementById('sentRequests');
    if (sentRequests.length === 0) {
        container.innerHTML = '<div class="exchange-empty"><i class="fas fa-paper-plane"></i><h3>No Sent Requests</h3><p>You haven\'t sent any exchange requests yet.</p></div>';
        return;
    }
    
    container.innerHTML = sentRequests.map(request => `
        <div class="exchange-request" data-id="${request.id}">
            <div class="request-info">
                <h4><i class="fas fa-paper-plane"></i> Exchange Request to ${request.owner.username}</h4>
                <p><strong>You want:</strong> ${request.requestedBook.title}</p>
                <p><strong>You offered:</strong> ${request.offeredBook.title}</p>
                <p><strong>Status:</strong> <span class="status-${request.status.toLowerCase()}">${request.status}</span></p>
                <p><strong>Sent:</strong> ${new Date(request.createdAt).toLocaleDateString()}</p>
            </div>
            <div class="request-actions">
                ${request.status === 'PENDING' ? `
                    <button class="cancel-btn" onclick="cancelRequest(${request.id})"><i class="fas fa-trash"></i> Cancel Request</button>
                ` : ''}
            </div>
        </div>
    `).join('');
}

async function toggleWishlist(bookId) {
    if (!authToken) {
        alert('Please login to add books to wishlist');
        return;
    }
    
    try {
        const isInWishlist = wishlist.includes(bookId);
        const method = isInWishlist ? 'DELETE' : 'POST';
        
        const response = await fetch(`${API_BASE}/wishlist/${bookId}`, {
            method: method,
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            if (isInWishlist) {
                wishlist = wishlist.filter(id => id !== bookId);
                console.log('Removed from wishlist:', bookId);
            } else {
                wishlist.push(bookId);
                console.log('Added to wishlist:', bookId);
            }
            
            // Update all heart icons for this book
            document.querySelectorAll(`[onclick="toggleWishlist(${bookId})"]`).forEach(heartBtn => {
                const heartIcon = heartBtn.querySelector('i');
                
                if (wishlist.includes(bookId)) {
                    heartBtn.classList.add('active');
                    heartIcon.className = 'fas fa-heart';
                } else {
                    heartBtn.classList.remove('active');
                    heartIcon.className = 'far fa-heart';
                }
            });
        } else {
            const errorData = await response.json();
            console.error('Wishlist error:', errorData);
            if (errorData.error && !errorData.error.includes('already in wishlist')) {
                alert(errorData.error);
            }
        }
    } catch (error) {
        console.error('Wishlist error:', error);
    }
}

async function loadWishlist() {
    console.log('=== LOADING WISHLIST ===');
    if (!authToken) {
        document.getElementById('wishlistGrid').innerHTML = `
            <div class="empty-wishlist">
                <h3>Please login to view your wishlist</h3>
            </div>
        `;
        return;
    }
    
    try {
        console.log('Fetching wishlist from API...');
        const response = await fetch(`${API_BASE}/wishlist`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        console.log('Wishlist response status:', response.status);
        
        if (response.ok) {
            const wishlistItems = await response.json();
            console.log('Wishlist items received:', wishlistItems);
            wishlist = wishlistItems.map(item => item.book.id);
            console.log('Updated wishlist array:', wishlist);
            
            if (wishlistItems.length === 0) {
                document.getElementById('wishlistGrid').innerHTML = `
                    <div class="empty-wishlist">
                        <i class="fas fa-heart-broken" style="font-size: 4rem; color: rgba(255,255,255,0.5); margin-bottom: 1rem;"></i>
                        <h3>Your wishlist is empty</h3>
                        <p>Add books to your wishlist by clicking the heart icon</p>
                    </div>
                `;
            } else {
                const books = wishlistItems.map(item => item.book);
                console.log('Displaying wishlist books:', books);
                displayBooks(books, 'wishlistGrid');
            }
        } else {
            const errorText = await response.text();
            console.error('Wishlist API error:', response.status, errorText);
        }
    } catch (error) {
        console.error('Failed to load wishlist:', error);
    }
}

async function acceptRequest(requestId) {
    try {
        const response = await fetch(`${API_BASE}/exchange-requests/${requestId}/accept`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            alert('Exchange request accepted! 🎉');
            loadReceivedRequests();
        } else {
            const error = await response.json();
            alert(error.error || 'Failed to accept request');
        }
    } catch (error) {
        console.error('Accept request error:', error);
        alert('Failed to accept request');
    }
}

async function declineRequest(requestId) {
    try {
        const response = await fetch(`${API_BASE}/exchange-requests/${requestId}/decline`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            alert('Exchange request declined.');
            loadReceivedRequests();
        } else {
            const error = await response.json();
            alert(error.error || 'Failed to decline request');
        }
    } catch (error) {
        console.error('Decline request error:', error);
        alert('Failed to decline request');
    }
}

async function cancelRequest(requestId) {
    try {
        const response = await fetch(`${API_BASE}/exchange-requests/${requestId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            alert('Exchange request cancelled.');
            loadSentRequests();
        } else {
            const error = await response.json();
            alert(error.error || 'Failed to cancel request');
        }
    } catch (error) {
        console.error('Cancel request error:', error);
        alert('Failed to cancel request');
    }
}

async function loadWishlistIds() {
    if (!authToken) return;
    
    try {
        const response = await fetch(`${API_BASE}/wishlist`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            const wishlistItems = await response.json();
            wishlist = wishlistItems.map(item => item.book.id);
            console.log('Loaded wishlist IDs:', wishlist);
        } else {
            console.error('Failed to load wishlist:', response.status);
        }
    } catch (error) {
        console.error('Failed to load wishlist IDs:', error);
    }
}

async function showBookDetails(bookId) {
    try {
        const response = await fetch(`${API_BASE}/books/${bookId}`);
        const book = await response.json();
        
        const listingType = (book.listingType || 'SALE').toLowerCase();
        const typeIcon = listingType === 'exchange' ? 'fas fa-exchange-alt' : 'fas fa-coins';
        const typeText = listingType === 'exchange' ? 'For Exchange' : `৳${book.price}`;
        
        document.getElementById('bookDetails').innerHTML = `
            <div class="book-detail-header">
                ${book.image ? `<img src="http://localhost:8080/uploads/${book.image}" class="book-detail-image" alt="${book.title}">` : `<div class="book-detail-image book-placeholder"><i class="fas fa-book"></i></div>`}
                <div class="book-detail-info">
                    <h2><i class="fas fa-book-open"></i> ${book.title}</h2>
                    <p class="book-author"><i class="fas fa-user-edit"></i> <strong>Author:</strong> ${book.author}</p>
                    <p class="book-price"><i class="${typeIcon}"></i> <strong>Price:</strong> ${typeText}</p>
                    <p class="book-condition"><i class="fas fa-star"></i> <strong>Condition:</strong> ${book.conditionType || book.condition_type}</p>
                    <p class="book-seller"><i class="fas fa-store"></i> <strong>Seller:</strong> ${book.seller ? book.seller.username : 'N/A'}</p>
                    <p class="book-contact"><i class="fas fa-envelope"></i> <strong>Contact:</strong> ${book.seller ? book.seller.email : 'N/A'}</p>
                </div>
            </div>
            ${book.description ? `
                <div class="book-description">
                    <h3><i class="fas fa-align-left"></i> Description</h3>
                    <div class="description-content">${book.description}</div>
                </div>
            ` : '<div class="no-description"><i class="fas fa-info-circle"></i> No description available</div>'}
            <div class="book-detail-actions">
                ${currentUser && book.seller && book.seller.id !== currentUser.id ? `
                    ${listingType === 'sale' ? `<button class="detail-action-btn buy-btn" onclick="showPaymentModal(${book.id}); closeModal();"><i class="fas fa-shopping-cart"></i> Buy Now</button>` : ''}
                    <button class="detail-action-btn exchange-btn" onclick="showExchangeModal(${book.id}); closeModal();"><i class="fas fa-exchange-alt"></i> Exchange</button>
                    <button class="detail-action-btn wishlist-btn" onclick="toggleWishlist(${book.id})"><i class="fas fa-heart"></i> Add to Wishlist</button>
                ` : ''}
                <button class="detail-action-btn review-btn" onclick="showReviewModal(${book.id}); closeModal();"><i class="fas fa-star"></i> View Reviews</button>
            </div>
        `;
        
        document.getElementById('bookModal').style.display = 'block';
    } catch (error) {
        alert('Failed to load book details');
    }
}

function closeModal() {
    document.getElementById('bookModal').style.display = 'none';
}

function closePaymentModal() {
    document.getElementById('paymentModal').style.display = 'none';
}

function closeExchangeModal() {
    document.getElementById('exchangeModal').style.display = 'none';
}

function closeReviewModal() {
    document.getElementById('reviewModal').style.display = 'none';
    currentRating = 0;
    document.getElementById('reviewText').value = '';
    document.querySelectorAll('.star').forEach(star => star.classList.remove('active'));
}

function updateAuthUI() {
    if (currentUser) {
        navBtns.login.classList.add('hidden');
        navBtns.logout.classList.remove('hidden');
        navBtns.sell.classList.remove('hidden');
        navBtns.myBooks.classList.remove('hidden');
        navBtns.wishlist.classList.remove('hidden');
        navBtns.exchangeRequests.classList.remove('hidden');
        navBtns.orders.classList.remove('hidden');
        navBtns.profile.classList.remove('hidden');
    } else {
        navBtns.login.classList.remove('hidden');
        navBtns.logout.classList.add('hidden');
        navBtns.sell.classList.add('hidden');
        navBtns.myBooks.classList.add('hidden');
        navBtns.wishlist.classList.add('hidden');
        navBtns.exchangeRequests.classList.add('hidden');
        navBtns.orders.classList.add('hidden');
        navBtns.profile.classList.add('hidden');
    }
}

function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    updateAuthUI();
    showPage('home');
    loadBooks(); // Reload books to show login required buttons
}

// Payment Modal Functions
function showPaymentModal(bookId) {
    if (!authToken) {
        alert('Please login to purchase books');
        showPage('auth');
        return;
    }
    
    fetch(`${API_BASE}/books/${bookId}`)
        .then(response => response.json())
        .then(book => {
            document.getElementById('paymentBookInfo').innerHTML = `
                <div style="text-align: center; margin-bottom: 2rem;">
                    <h4>${book.title}</h4>
                    <p>by ${book.author}</p>
                    <p class="book-price"><span style="font-size: 1.2em; font-weight: bold;">৳</span>${book.price}</p>
                </div>
            `;
            document.getElementById('paymentModal').style.display = 'block';
        });
}

function closePaymentModal() {
    document.getElementById('paymentModal').style.display = 'none';
}

// Exchange Modal Functions
function showExchangeModal(bookId) {
    if (!authToken) {
        alert('Please login to exchange books');
        showPage('auth');
        return;
    }
    
    Promise.all([
        fetch(`${API_BASE}/books/${bookId}`).then(r => r.json()),
        fetch(`${API_BASE}/my-books`, { headers: { 'Authorization': `Bearer ${authToken}` } }).then(r => r.json())
    ]).then(([book, myBooks]) => {
        // Filter out the book being requested (can't exchange a book for itself)
        const availableBooks = myBooks.filter(myBook => myBook.id !== bookId);
        
        document.getElementById('exchangeBookInfo').innerHTML = `
            <div style="text-align: center; margin-bottom: 2rem;">
                <h4>Exchange for: ${book.title}</h4>
                <p>by ${book.author}</p>
            </div>
        `;
        
        if (availableBooks.length === 0) {
            document.getElementById('myBooksForExchange').innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #bdc3c7;">
                    <i class="fas fa-book" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                    <h4>No Books Available for Exchange</h4>
                    <p>You need to list at least one book to exchange with others.</p>
                    <button onclick="closeExchangeModal(); showPage('sell');" style="background: #3498db; color: white; border: none; padding: 0.8rem 1.5rem; border-radius: 5px; cursor: pointer; margin-top: 1rem;">
                        <i class="fas fa-plus"></i> List a Book
                    </button>
                </div>
            `;
            document.getElementById('proposeExchangeBtn').style.display = 'none';
        } else {
            document.getElementById('myBooksForExchange').innerHTML = availableBooks.map(myBook => `
                <div class="exchange-book-item" onclick="selectExchangeBook(${myBook.id})" data-book-id="${myBook.id}">
                    <div style="font-weight: bold;">${myBook.title}</div>
                    <div style="font-size: 0.9rem; color: #bdc3c7;">${myBook.author}</div>
                    <div style="color: #27ae60;"><span style="font-size: 1.2em; font-weight: bold;">৳</span>${myBook.price}</div>
                </div>
            `).join('');
            console.log('Available books for exchange:', availableBooks);
            document.getElementById('proposeExchangeBtn').style.display = 'block';
        }
        
        const modal = document.getElementById('exchangeModal');
        modal.dataset.bookId = bookId;
        modal.style.display = 'block';
    }).catch(error => {
        console.error('Exchange modal error:', error);
        alert('Failed to load exchange options');
    });
}

function selectExchangeBook(bookId) {
    document.querySelectorAll('.exchange-book-item').forEach(item => {
        item.classList.remove('selected');
    });
    document.querySelector(`[data-book-id="${bookId}"]`).classList.add('selected');
}

function closeExchangeModal() {
    document.getElementById('exchangeModal').style.display = 'none';
}

// Review Modal Functions
let currentRating = 0;
let currentBookId = null;

async function checkUserCanReview(bookId) {
    if (!authToken) return false;
    
    try {
        // Check if user has any accepted exchange requests involving this book
        const [sentResponse, receivedResponse] = await Promise.all([
            fetch(`${API_BASE}/exchange-requests/sent`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            }),
            fetch(`${API_BASE}/exchange-requests/received`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            })
        ]);
        
        if (sentResponse.ok && receivedResponse.ok) {
            const sentRequests = await sentResponse.json();
            const receivedRequests = await receivedResponse.json();
            
            // Check if user has successfully exchanged for this book
            const hasExchanged = sentRequests.some(req => 
                req.requestedBook.id === bookId && req.status === 'ACCEPTED'
            ) || receivedRequests.some(req => 
                req.offeredBook.id === bookId && req.status === 'ACCEPTED'
            );
            
            return hasExchanged;
        }
        
        return false;
    } catch (error) {
        console.error('Error checking review eligibility:', error);
        return false;
    }
}

async function showReviewModal(bookId) {
    currentBookId = bookId;
    try {
        const [bookResponse, reviewsResponse] = await Promise.all([
            fetch(`${API_BASE}/books/${bookId}`),
            fetch(`${API_BASE}/books/${bookId}/reviews`)
        ]);
        
        const book = await bookResponse.json();
        const reviews = await reviewsResponse.json();
        
        document.getElementById('reviewBookInfo').innerHTML = `
            <div style="text-align: center; margin-bottom: 2rem;">
                <h4>${book.title}</h4>
                <p>by ${book.author}</p>
            </div>
        `;
        
        // Hide/show add review section based on authentication and ownership
        const addReviewSection = document.querySelector('.add-review');
        // Clear any existing messages
        const existingLoginMessage = document.getElementById('loginRequiredMessage');
        const existingCannotMessage = document.getElementById('cannotReviewMessage');
        if (existingLoginMessage) existingLoginMessage.remove();
        if (existingCannotMessage) existingCannotMessage.remove();
        
        if (!authToken || !currentUser) {
            addReviewSection.style.display = 'none';
            // Add login message
            const message = document.createElement('div');
            message.id = 'loginRequiredMessage';
            message.style.cssText = 'background: rgba(255,107,107,0.2); padding: 1rem; border-radius: 10px; margin: 1rem 0; text-align: center; color: #ff6b6b; border: 1px solid #ff6b6b;';
            message.innerHTML = '<i class="fas fa-sign-in-alt"></i> Please login to write reviews';
            addReviewSection.parentNode.insertBefore(message, addReviewSection);
        } else if (book.seller && book.seller.id === currentUser.id) {
            // Can't review your own book
            addReviewSection.style.display = 'none';
        } else {
            // Check if user has bought or exchanged this book
            checkUserCanReview(bookId).then(canReview => {
                if (canReview) {
                    addReviewSection.style.display = 'block';
                } else {
                    addReviewSection.style.display = 'none';
                    // Add message explaining why they can't review
                    const message = document.createElement('div');
                    message.id = 'cannotReviewMessage';
                    message.style.cssText = 'background: rgba(255,193,7,0.2); padding: 1rem; border-radius: 10px; margin: 1rem 0; text-align: center; color: #ffc107; border: 1px solid #ffc107;';
                    message.innerHTML = '<i class="fas fa-info-circle"></i> You can only review books you have purchased or exchanged';
                    addReviewSection.parentNode.insertBefore(message, addReviewSection);
                }
            });
        }
        
        if (reviews.length === 0) {
            document.getElementById('reviewsList').innerHTML = `
                <div style="text-align: center; color: #bdc3c7; padding: 2rem;">
                    <p>No reviews yet. Be the first to review this book!</p>
                </div>
            `;
        } else {
            document.getElementById('reviewsList').innerHTML = reviews.map(review => `
                <div class="review-item">
                    <div class="review-stars">${'★'.repeat(review.rating)}${'☆'.repeat(5-review.rating)}</div>
                    <div><strong>${review.user.username}:</strong> ${review.comment}</div>
                    <div style="font-size: 0.8rem; color: #bdc3c7;">${new Date(review.createdAt).toLocaleDateString()}</div>
                </div>
            `).join('');
        }
        
        document.getElementById('reviewModal').style.display = 'block';
    } catch (error) {
        console.error('Failed to load reviews:', error);
    }
}



// Additional event listeners
function setupModalEventListeners() {
    // Star rating functionality
    document.querySelectorAll('.star').forEach(star => {
        star.addEventListener('click', () => {
            currentRating = parseInt(star.dataset.rating);
            updateStarDisplay();
        });
        
        star.addEventListener('mouseover', () => {
            const rating = parseInt(star.dataset.rating);
            highlightStars(rating);
        });
    });
    
    const starRating = document.querySelector('.star-rating');
    if (starRating) {
        starRating.addEventListener('mouseleave', () => {
            updateStarDisplay();
        });
    }
    
    // Payment form
    const paymentForm = document.getElementById('paymentForm');
    if (paymentForm) {
        paymentForm.addEventListener('submit', handlePayment);
    }
    
    // Exchange proposal
    const proposeBtn = document.getElementById('proposeExchangeBtn');
    if (proposeBtn) {
        proposeBtn.addEventListener('click', handleExchange);
    }
    

    
    // Review submission
    const submitReviewBtn = document.getElementById('submitReviewBtn');
    if (submitReviewBtn) {
        submitReviewBtn.addEventListener('click', handleReviewSubmission);
    }
    
    // Search functionality
    const searchBtn = document.getElementById('searchBtn');
    const searchInput = document.getElementById('searchInput');
    if (searchBtn) searchBtn.addEventListener('click', handleSearch);
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleSearch();
        });
    }
    
    // Filter tabs functionality
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const filter = e.target.getAttribute('data-filter');
            handleFilter(filter);
            
            // Update active tab
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
        });
    });
    
    // Listing type toggle
    document.querySelectorAll('input[name="listingType"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            const priceGroup = document.querySelector('.price-group');
            const priceField = document.getElementById('priceField');
            if (e.target.value === 'exchange') {
                priceGroup.style.display = 'none';
                priceField.required = false;
                priceField.value = '0';
            } else {
                priceGroup.style.display = 'block';
                priceField.required = true;
                priceField.value = '';
            }
        });
    });
}

// Call setup function after DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    setupModalEventListeners();
    
    // Edit profile event listeners
    const editProfileBtn = document.getElementById('editProfileBtn');
    if (editProfileBtn) {
        editProfileBtn.addEventListener('click', showEditProfileModal);
    }
    
    const editProfileForm = document.getElementById('editProfileForm');
    if (editProfileForm) {
        editProfileForm.addEventListener('submit', handleProfileUpdate);
    }
    
    // Registration file upload click handler
    const registerFileUploadArea = document.querySelector('#registerForm .file-upload-area');
    const registerFileInput = document.getElementById('registerProfilePicture');
    if (registerFileUploadArea && registerFileInput) {
        registerFileUploadArea.addEventListener('click', () => {
            registerFileInput.click();
        });
        
        registerFileInput.addEventListener('change', (e) => {
            const fileName = e.target.files[0]?.name;
            if (fileName) {
                registerFileUploadArea.querySelector('p').textContent = `Selected: ${fileName}`;
            }
        });
    }
});

function updateStarDisplay() {
    document.querySelectorAll('.star').forEach((star, index) => {
        if (index < currentRating) {
            star.classList.add('active');
        } else {
            star.classList.remove('active');
        }
    });
}

function highlightStars(rating) {
    document.querySelectorAll('.star').forEach((star, index) => {
        if (index < rating) {
            star.style.color = '#ffd700';
        } else {
            star.style.color = '#ddd';
        }
    });
}

async function handlePayment(e) {
    e.preventDefault();
    
    if (!authToken) {
        alert('Please login first');
        return;
    }
    
    const bookId = document.getElementById('paymentModal').dataset.bookId;
    
    try {
        const response = await fetch(`${API_BASE}/transactions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ bookId: parseInt(bookId) })
        });
        
        if (response.ok) {
            alert('Payment processed successfully! 🎉\nYour book will be shipped soon.');
            closePaymentModal();
            loadBooks(); // Refresh books list
        } else {
            const error = await response.json();
            alert(error.error || 'Payment failed');
        }
    } catch (error) {
        console.error('Payment error:', error);
        alert('Payment failed. Please try again.');
    }
}

async function handleExchange(e) {
    const selectedBook = document.querySelector('.exchange-book-item.selected');
    if (!selectedBook) {
        alert('Please select a book to exchange');
        return;
    }
    
    const offeredBookId = selectedBook.dataset.bookId;
    const requestedBookId = document.getElementById('exchangeModal').dataset.bookId;
    
    try {
        const formData = new FormData();
        formData.append('requestedBookId', requestedBookId);
        formData.append('offeredBookId', offeredBookId);
        formData.append('message', 'Exchange request');
        
        const response = await fetch(`${API_BASE}/exchange-requests`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` },
            body: formData
        });
        
        if (response.ok) {
            alert('Exchange proposal sent! 📚\nThe seller will be notified.');
            closeExchangeModal();
            loadSentRequests();
        } else {
            const error = await response.json();
            alert(error.error || 'Failed to send exchange request');
        }
    } catch (error) {
        console.error('Exchange request error:', error);
        alert('Failed to send exchange request');
    }
}

async function handleReviewSubmission() {
    if (!authToken) {
        alert('Please login to submit a review');
        return;
    }
    
    if (currentRating === 0) {
        alert('Please select a rating');
        return;
    }
    
    const reviewText = document.getElementById('reviewText').value;
    if (!reviewText.trim()) {
        alert('Please write a review');
        return;
    }
    
    try {
        const bookId = currentBookId;
        const formData = new FormData();
        formData.append('rating', currentRating);
        formData.append('comment', reviewText);
        
        const response = await fetch(`${API_BASE}/books/${bookId}/reviews`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` },
            body: formData
        });
        
        if (response.ok) {
            alert('Review submitted successfully! ⭐');
            closeReviewModal();
            // Reload reviews
            showReviewModal(bookId);
        } else {
            const error = await response.json();
            alert(error.error || 'Failed to submit review');
        }
    } catch (error) {
        console.error('Review submission error:', error);
        alert('Failed to submit review');
    }
}

function handleSearch() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const bookCards = document.querySelectorAll('.book-card');
    
    bookCards.forEach(card => {
        const title = card.querySelector('.book-title').textContent.toLowerCase();
        const author = card.querySelector('.book-author').textContent.toLowerCase();
        
        if (title.includes(searchTerm) || author.includes(searchTerm)) {
            card.style.display = 'block';
        } else {
            card.style.display = 'none';
        }
    });
}

function handleFilter(filter) {
    const bookCards = document.querySelectorAll('.book-card');
    
    bookCards.forEach(card => {
        if (filter === 'all') {
            card.style.display = 'block';
        } else if (filter === 'sale') {
            if (card.classList.contains('sale-listing')) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        } else if (filter === 'exchange') {
            if (card.classList.contains('exchange-listing')) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        }
    });
}

async function deleteBook(bookId) {
    if (!authToken) {
        alert('Please login first');
        return;
    }
    
    if (!confirm('Are you sure you want to delete this book listing? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/books/${bookId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            alert('Book deleted successfully! 📚');
            // Reload the current page's books
            if (pages.myBooks.classList.contains('active')) {
                loadMyBooks();
            } else {
                loadBooks();
            }
        } else {
            const error = await response.json();
            alert(error.error || 'Failed to delete book');
        }
    } catch (error) {
        console.error('Delete book error:', error);
        alert('Failed to delete book');
    }
}

function showEditProfileModal() {
    if (!currentUser) return;
    
    document.getElementById('editUsername').value = currentUser.username;
    document.getElementById('editEmail').value = currentUser.email;
    document.getElementById('editPassword').value = '';
    document.getElementById('editProfileModal').style.display = 'block';
}

function closeEditProfileModal() {
    document.getElementById('editProfileModal').style.display = 'none';
}

// Add close handler for edit profile modal
document.addEventListener('DOMContentLoaded', () => {
    const editProfileModal = document.getElementById('editProfileModal');
    if (editProfileModal) {
        const closeBtn = editProfileModal.querySelector('.close');
        if (closeBtn) {
            closeBtn.addEventListener('click', closeEditProfileModal);
        }
    }
});

async function handleProfileUpdate(e) {
    e.preventDefault();
    
    const username = document.getElementById('editUsername').value.trim();
    const email = document.getElementById('editEmail').value.trim();
    const password = document.getElementById('editPassword').value;
    const profilePictureFile = document.getElementById('profilePictureInput').files[0];
    
    if (!username || !email) {
        alert('Username and email are required');
        return;
    }
    
    try {
        const formData = new FormData();
        formData.append('username', username);
        formData.append('email', email);
        if (password) {
            formData.append('password', password);
        }
        if (profilePictureFile) {
            formData.append('profilePicture', profilePictureFile);
        }
        
        const response = await fetch(`${API_BASE}/profile`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${authToken}`
            },
            body: formData
        });
        
        if (response.ok) {
            const updatedUser = await response.json();
            currentUser = updatedUser;
            localStorage.setItem('user', JSON.stringify(currentUser));
            
            alert('Profile updated successfully! 🎉');
            closeEditProfileModal();
            loadProfile();
        } else {
            const errorText = await response.text();
            alert(`Failed to update profile: ${response.status} - ${errorText}`);
        }
    } catch (error) {
        console.error('Profile update error:', error);
        alert('Failed to update profile: ' + error.message);
    }
}

async function loadProfile() {
    if (!currentUser) return;
    
    document.getElementById('profileUsername').textContent = currentUser.username;
    document.getElementById('profileEmail').textContent = currentUser.email;
    document.getElementById('profileJoinDate').textContent = new Date().toLocaleDateString();
    
    // Display profile picture
    const profilePicDisplay = document.getElementById('profilePictureDisplay');
    const defaultPicDisplay = document.getElementById('defaultProfileDisplay');
    
    if (currentUser.profilePicture) {
        profilePicDisplay.src = `http://localhost:8080/uploads/profiles/${currentUser.profilePicture}`;
        profilePicDisplay.style.display = 'block';
        defaultPicDisplay.style.display = 'none';
    } else {
        profilePicDisplay.style.display = 'none';
        defaultPicDisplay.style.display = 'flex';
    }
    
    try {
        const [booksRes, wishlistRes, exchangeRes] = await Promise.all([
            fetch(`${API_BASE}/my-books`, { headers: { 'Authorization': `Bearer ${authToken}` } }),
            fetch(`${API_BASE}/wishlist`, { headers: { 'Authorization': `Bearer ${authToken}` } }),
            fetch(`${API_BASE}/exchange-requests/sent`, { headers: { 'Authorization': `Bearer ${authToken}` } })
        ]);
        
        const books = booksRes.ok ? await booksRes.json() : [];
        const wishlist = wishlistRes.ok ? await wishlistRes.json() : [];
        const exchanges = exchangeRes.ok ? await exchangeRes.json() : [];
        
        document.getElementById('totalBooks').textContent = books.length;
        document.getElementById('totalWishlist').textContent = wishlist.length;
        document.getElementById('totalExchanges').textContent = exchanges.length;
    } catch (error) {
        console.error('Failed to load profile stats:', error);
    }
}

// Orders functionality
let purchaseOrders = [];
let salesOrders = [];
let exchangeOrders = [];

function showOrdersTab(tabType) {
    // Clear all containers first
    document.getElementById('purchasesOrders').innerHTML = '';
    document.getElementById('salesOrders').innerHTML = '';
    document.getElementById('exchangesOrders').innerHTML = '';
    
    // Update tab visibility
    document.querySelectorAll('.orders-content').forEach(content => content.classList.remove('active'));
    document.querySelectorAll('.orders-tabs .tab-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(tabType + 'Orders').classList.add('active');
    event.target.classList.add('active');
    
    // Load only the selected tab's data
    if (tabType === 'purchases') {
        loadPurchaseOrders();
    } else if (tabType === 'sales') {
        loadSalesOrders();
    } else if (tabType === 'exchanges') {
        loadExchangeOrders();
    }
}

async function loadOrders() {
    if (!authToken) return;
    
    try {
        const [purchasesRes, salesRes, exchangesRes] = await Promise.all([
            fetch(`${API_BASE}/transactions/purchases`, { headers: { 'Authorization': `Bearer ${authToken}` } }),
            fetch(`${API_BASE}/transactions/sales`, { headers: { 'Authorization': `Bearer ${authToken}` } }),
            loadExchangeHistory()
        ]);
        
        if (purchasesRes.ok) {
            purchaseOrders = await purchasesRes.json();
        }
        if (salesRes.ok) {
            salesOrders = await salesRes.json();
        }
        
        updateOrdersTabCounts();
        loadPurchaseOrders();
    } catch (error) {
        console.error('Failed to load orders:', error);
        purchaseOrders = [];
        salesOrders = [];
        exchangeOrders = [];
        updateOrdersTabCounts();
        loadPurchaseOrders();
    }
}

async function loadExchangeHistory() {
    try {
        const [sentRes, receivedRes] = await Promise.all([
            fetch(`${API_BASE}/exchange-requests/sent`, { headers: { 'Authorization': `Bearer ${authToken}` } }),
            fetch(`${API_BASE}/exchange-requests/received`, { headers: { 'Authorization': `Bearer ${authToken}` } })
        ]);
        
        const sentRequests = sentRes.ok ? await sentRes.json() : [];
        const receivedRequests = receivedRes.ok ? await receivedRes.json() : [];
        
        // Only include accepted exchanges
        const acceptedSent = sentRequests.filter(req => req.status === 'ACCEPTED');
        const acceptedReceived = receivedRequests.filter(req => req.status === 'ACCEPTED');
        
        exchangeOrders = [...acceptedSent, ...acceptedReceived];
    } catch (error) {
        console.error('Failed to load exchange history:', error);
        exchangeOrders = [];
    }
}

function updateOrdersTabCounts() {
    const tabs = document.querySelectorAll('.orders-tabs .tab-btn');
    if (tabs.length >= 3) {
        tabs[0].textContent = `My Purchases (${purchaseOrders.length})`;
        tabs[1].textContent = `My Sales (${salesOrders.length})`;
        tabs[2].textContent = `My Exchanges (${exchangeOrders.length})`;
    }
}

function loadPurchaseOrders() {
    const container = document.getElementById('purchasesOrders');
    
    if (purchaseOrders.length === 0) {
        container.innerHTML = `
            <div class="orders-empty">
                <i class="fas fa-shopping-bag" style="font-size: 4rem; color: rgba(255,255,255,0.5); margin-bottom: 1rem;"></i>
                <h3>No Purchases Yet</h3>
                <p>Start buying books to see your order history here</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = purchaseOrders.map(order => `
        <div class="order-item purchase-order">
            <div class="order-header">
                <div class="order-info">
                    <h4><i class="fas fa-book"></i> ${order.book.title}</h4>
                    <p><i class="fas fa-user"></i> by ${order.book.author}</p>
                    <p><i class="fas fa-store"></i> Seller: ${order.seller.username}</p>
                </div>
                <div class="order-amount">
                    <span class="amount">৳${order.amount}</span>
                    <span class="status status-${order.status.toLowerCase()}">${order.status}</span>
                </div>
            </div>
            <div class="order-details">
                <p><i class="fas fa-calendar"></i> Ordered: ${new Date(order.createdAt).toLocaleDateString()}</p>
                <p><i class="fas fa-credit-card"></i> Transaction ID: #${order.id}</p>
            </div>
        </div>
    `).join('');
}

function loadSalesOrders() {
    const container = document.getElementById('salesOrders');
    
    if (salesOrders.length === 0) {
        container.innerHTML = `
            <div class="orders-empty">
                <i class="fas fa-coins" style="font-size: 4rem; color: rgba(255,255,255,0.5); margin-bottom: 1rem;"></i>
                <h3>No Sales Yet</h3>
                <p>List books for sale to start earning money</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = salesOrders.map(order => `
        <div class="order-item sale-order">
            <div class="order-header">
                <div class="order-info">
                    <h4><i class="fas fa-book"></i> ${order.book.title}</h4>
                    <p><i class="fas fa-user"></i> by ${order.book.author}</p>
                    <p><i class="fas fa-user-check"></i> Buyer: ${order.buyer.username}</p>
                </div>
                <div class="order-amount">
                    <span class="amount">৳${order.amount}</span>
                    <span class="status status-${order.status.toLowerCase()}">${order.status}</span>
                </div>
            </div>
            <div class="order-details">
                <p><i class="fas fa-calendar"></i> Sold: ${new Date(order.createdAt).toLocaleDateString()}</p>
                <p><i class="fas fa-credit-card"></i> Transaction ID: #${order.id}</p>
            </div>
        </div>
    `).join('');
}

function loadExchangeOrders() {
    const container = document.getElementById('exchangesOrders');
    
    if (exchangeOrders.length === 0) {
        container.innerHTML = `
            <div class="orders-empty">
                <i class="fas fa-exchange-alt" style="font-size: 4rem; color: rgba(255,255,255,0.5); margin-bottom: 1rem;"></i>
                <h3>No Exchanges Yet</h3>
                <p>Start exchanging books to see your exchange history here</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = exchangeOrders.map(exchange => {
        const isRequester = exchange.requester.id === currentUser.id;
        const otherUser = isRequester ? exchange.owner : exchange.requester;
        const myBook = isRequester ? exchange.offeredBook : exchange.requestedBook;
        const theirBook = isRequester ? exchange.requestedBook : exchange.offeredBook;
        
        return `
            <div class="order-item exchange-order">
                <div class="order-header">
                    <div class="order-info">
                        <h4><i class="fas fa-exchange-alt"></i> Book Exchange with ${otherUser.username}</h4>
                        <p><i class="fas fa-arrow-right"></i> You gave: ${myBook.title}</p>
                        <p><i class="fas fa-arrow-left"></i> You received: ${theirBook.title}</p>
                    </div>
                    <div class="order-amount">
                        <span class="exchange-badge">EXCHANGED</span>
                        <span class="status status-completed">COMPLETED</span>
                    </div>
                </div>
                <div class="order-details">
                    <p><i class="fas fa-calendar"></i> Exchanged: ${new Date(exchange.updatedAt || exchange.createdAt).toLocaleDateString()}</p>
                    <p><i class="fas fa-handshake"></i> Exchange ID: #${exchange.id}</p>
                </div>
            </div>
        `;
    }).join('');
}