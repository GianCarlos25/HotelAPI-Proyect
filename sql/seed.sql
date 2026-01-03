-- Password is '123456' for all users

-- 1. Usuarios
INSERT INTO users (email, password_hash, role) VALUES 
('admin@hotel.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),
('pepito@email.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'user'),
('ana@email.com',    '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'user');

-- 2. Hoteles
INSERT INTO hotels (name, location, description) VALUES 
('Gran Hotel Paraíso', 'Cancún', 'Resort 5 estrellas con vistas al mar Caribe.'),
('Hotel Montaña Mágica', 'Andorra', 'Acogedora cabaña en la nieve ideal para esquiar.'),
('Urban City Hotel', 'Madrid', 'En pleno centro de la ciudad, perfecto para negocios.');

-- 3. Reservas (Vinculadas a usuarios y hoteles existentes)
-- Pepito (id=2) reserva Habitación 1 en Gran Hotel (id=1)
INSERT INTO reservations (user_id, hotel_id, room_number, check_in, check_out, total_price) VALUES 
(2, 1, 1, '2024-07-01', '2024-07-07', 1200.00),
-- Ana (id=3) reserva Habitación 3 en Hotel Montaña (id=2)
(3, 2, 3, '2024-02-15', '2024-02-20', 450.00);
