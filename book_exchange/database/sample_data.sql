USE book_exchange;

-- Sample users (password is 'password123' hashed)
INSERT INTO users (username, email, password) VALUES 
('john_doe', 'john@example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi'),
('jane_smith', 'jane@example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi'),
('book_lover', 'booklover@example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi');

-- Sample books
INSERT INTO books (title, author, price, condition_type, description, seller_id) VALUES 
('The Great Gatsby', 'F. Scott Fitzgerald', 12.99, 'good', 'Classic American literature in good condition', 1),
('To Kill a Mockingbird', 'Harper Lee', 15.50, 'like_new', 'Excellent condition, barely used', 2),
('1984', 'George Orwell', 10.00, 'fair', 'Some wear but still readable', 1),
('Pride and Prejudice', 'Jane Austen', 8.99, 'good', 'Classic romance novel', 3),
('The Catcher in the Rye', 'J.D. Salinger', 11.25, 'new', 'Brand new, never opened', 2);