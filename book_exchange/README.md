# Book Exchange & Sell App

A complete web application for buying and selling books with user authentication, book listings, and image uploads.

## Features

- User registration and authentication
- Book listing with images
- Browse available books
- View book details
- Manage your listed books
- Responsive design

## Tech Stack

- **Frontend**: HTML, CSS, JavaScript
- **Backend**: Spring Boot, Java
- **Database**: MySQL
- **Authentication**: JWT tokens
- **File Upload**: Spring Boot Multipart

## Setup Instructions

### 1. Database Setup
1. Install MySQL and start the service
2. Run the SQL script: `mysql -u root -p < database/schema.sql`
3. Update database credentials in `backend/server.js`

### 2. Backend Setup (Spring Boot)
```bash
cd java_backend
mvn clean install
mvn spring-boot:run
```
Or use the provided batch file:
```bash
cd java_backend
run.bat
```

### 3. Frontend Setup
1. Open `frontend/index.html` in a web browser
2. Or serve with a local server:
```bash
cd frontend
python -m http.server 3000
```

## API Endpoints

- `POST /api/register` - User registration
- `POST /api/login` - User login
- `POST /api/books` - Add new book (authenticated)
- `GET /api/books` - Get all available books
- `GET /api/books/:id` - Get book details
- `GET /api/my-books` - Get user's books (authenticated)

## Default Configuration

- Backend runs on port 8080
- Frontend can be served on any port
- MySQL connection: localhost, user: root, password: password
- Database name: book_exchange

## Usage

1. Register a new account or login
2. Click "Sell Book" to list your books
3. Browse available books on the home page
4. Click on any book to view details and seller contact
5. Manage your listings in "My Books"