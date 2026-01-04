<?php
declare(strict_types=1);

// ==========================================
// 1. CARGADORES Y LIBRERÍAS
// ==========================================
// 'autoload.php' carga automáticamente las librerías que instalamos con Composer (como PHP-JWT).
require __DIR__ . '/../vendor/autoload.php';
// 'db.php' es nuestro archivo para conectar a la Base de Datos.
require __DIR__ . '/../src/db.php';

use Firebase\JWT\JWT; // Herramienta para CREAR y LEER tokens
use Firebase\JWT\Key; // Herramienta para gestionar la clave secreta

// ==========================================
// 2. CONFIGURACIÓN DE CABECERAS (HEADERS)
// ==========================================
header('Content-Type: application/json; charset=utf-8');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

// ==========================================
// 3. LIMPIEZA DE RUTAS (SOLUCIÓN XAMPP)
// ==========================================
// XAMPP a veces ensucia las rutas con carpetas extra (/hotel-api/public/...).
// Este bloque "pela" la URL para dejarla limpia (ej: solo '/api/auth/login').

$method = $_SERVER['REQUEST_METHOD']; // GET, POST, DELETE...
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$scriptDir = dirname($_SERVER['SCRIPT_NAME']);

// Limpiamos la carpeta del proyecto de la ruta
if ($scriptDir !== '/' && strpos($path, $scriptDir) === 0) {
    $path = substr($path, strlen($scriptDir));
}
// Limpiamos '/index.php' si aparece
if (strpos($path, '/index.php') === 0) {
    $path = substr($path, 10);
}
// Si está vacía, es la raíz '/'
if ($path === '' || $path === false) {
    $path = '/';
}

// ==========================================
// 4. SEGURIDAD Y TOKENS (JWT)
// ==========================================

// CLAVE SECRETA:

function getSecret(): string
{
    return envv('JWT_SECRET');
}

// FUNCIÓN (authenticate)
// Verifica si el usuario trae un Token válido en la cabecera "Authorization".
// Si es válido, nos devuelve los datos del usuario (ID, email, rol).
function authenticate(): object
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';

    // Buscamos el texto "Bearer eyJhbGciOi..."
    if (!preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
        http_response_code(401);
        echo json_encode(['error' => 'Necesitas un Token (Login primero)']);
        exit;
    }

    $token = $matches[1];
    try {
        // Intentamos descifrar el token con nuestra clave secreta.
        $key = new Key(getSecret(), 'HS256');
        return JWT::decode($token, $key);
    } catch (Exception $e) {
        http_response_code(401);
        echo json_encode(['error' => 'Token inválido o expirado']);
        exit;
    }
}

// ==========================================
// 5. ENRUTADOR (ROUTER)
// ==========================================

switch (true) {

    // --- REGISTRO DE USUARIO (Crear cuenta) ---
    case $path === '/api/auth/register' && $method === 'POST':
        $data = json_decode(file_get_contents('php://input'), true);

        // Validación básica
        if (empty($data['email']) || empty($data['password'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Faltan datos']);
            exit;
        }

        $pdo = db();
        // Verificamos que no exista ya ese email
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute([$data['email']]);
        if ($stmt->fetch()) {
            http_response_code(409);
            echo json_encode(['error' => 'El usuario ya existe']);
            exit;
        }

        // Usamos password_hash() para "encriptarla" de forma segura.
        $passHash = password_hash($data['password'], PASSWORD_DEFAULT);

        $stmt = $pdo->prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'user')");
        $stmt->execute([$data['email'], $passHash]);

        http_response_code(201);
        echo json_encode(['message' => 'Usuario registrado.']);
        break;


    // --- LOGIN (Iniciar sesión y recibir Token) ---
    case $path === '/api/auth/login' && $method === 'POST':
        $data = json_decode(file_get_contents('php://input'), true);
        $pdo = db();

        $stmt = $pdo->prepare('SELECT id, email, password_hash, role FROM users WHERE email = ?');
        $stmt->execute([$data['email'] ?? '']);
        $user = $stmt->fetch();

        // SEGURIDAD: Usamos password_verify() para comparar la clave escrita con la encriptada.
        // Si no coinciden, devolvemos error 401.
        if (!$user || !password_verify($data['password'] ?? '', $user['password_hash'])) {
            http_response_code(401);
            echo json_encode(['error' => 'Credenciales incorrectas']);
            exit;
        }

        // Si todo es correcto, generamos el Token JWT (JSON Web Token)
        $payload = [
            'sub' => $user['id'],      // ID usuario
            'email' => $user['email'], // Email
            'role' => $user['role'],   // Rol
            'iat' => time(),           // Fecha creación
            'exp' => time() + 3600     // Caducidad (1 hora)
        ];

        $jwt = JWT::encode($payload, getSecret(), 'HS256');
        echo json_encode(['token' => $jwt, 'role' => $user['role'], 'user_id' => $user['id']]);
        break;


    // --- LISTAR HOTELES (Público) ---
    case $path === '/api/hotels' && $method === 'GET':
        $pdo = db();
        $stmt = $pdo->query('SELECT * FROM hotels');
        echo json_encode($stmt->fetchAll());
        break;


    // --- VER RESERVAS (Privado) ---
    case $path === '/api/reservations' && $method === 'GET':
        // authenticate() detiene el script si no hay token válido
        $userToken = authenticate();

        $pdo = db();

        // Si es ADMIN, ve todo. Si es USER, ve solo lo suyo.
        if ($userToken->role === 'admin') {
            $sql = "SELECT r.*, u.email as user_email, h.name as hotel_name 
                    FROM reservations r 
                    JOIN users u ON r.user_id = u.id 
                    JOIN hotels h ON r.hotel_id = h.id 
                    ORDER BY r.created_at DESC";
            $stmt = $pdo->query($sql);
        } else {
            $sql = "SELECT r.*, h.name as hotel_name 
                    FROM reservations r 
                    JOIN hotels h ON r.hotel_id = h.id 
                    WHERE r.user_id = ? 
                    ORDER BY r.created_at DESC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([$userToken->sub]);
        }
        echo json_encode($stmt->fetchAll());
        break;


    // --- LISTAR USUARIOS (Solo Admin) ---
    case $path === '/api/users' && $method === 'GET':
        $userToken = authenticate();
        if ($userToken->role !== 'admin') {
            http_response_code(403);
            echo json_encode(['error' => 'Acceso denegado']);
            exit;
        }
        $pdo = db();
        $stmt = $pdo->query('SELECT id, email, role FROM users'); // No enviamos contraseñas
        echo json_encode($stmt->fetchAll());
        break;


    // --- CREAR RESERVA (Privado) ---
    case $path === '/api/reservations' && $method === 'POST':
        $userToken = authenticate();
        $data = json_decode(file_get_contents('php://input'), true);

        if (empty($data['hotel_id']) || empty($data['room_number']) || empty($data['check_in']) || empty($data['check_out'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Faltan datos']);
            exit;
        }

        // VALIDACIÓN DE FECHAS
        if (strtotime($data['check_out']) <= strtotime($data['check_in'])) {
            http_response_code(400);
            echo json_encode(['error' => 'La fecha de salida debe ser posterior a la fecha de entrada']);
            exit;
        }

        $pdo = db();

        // Determinar para quién es la reserva
        $targetUserId = $userToken->sub; // Por defecto, para mí mismo

        // Si soy ADMIN y me pasan un ID de usuario objetivo, lo uso
        if ($userToken->role === 'admin' && !empty($data['target_user_id'])) {
            $targetUserId = $data['target_user_id'];
        }

        // CONTROL DE DISPONIBILIDAD:
        // Buscamos si ya existe una reserva en ese Hotel + Habitación que solape con las fechas.
        // Lógica: (EntradaNueva < SalidaVieja) Y (SalidaNueva > EntradaVieja)
        $sqlCheck = "SELECT COUNT(*) FROM reservations 
                     WHERE hotel_id = ? AND room_number = ? 
                     AND (check_in < ? AND check_out > ?)";

        $stmtCheck = $pdo->prepare($sqlCheck);
        $stmtCheck->execute([
            $data['hotel_id'],
            $data['room_number'],
            $data['check_out'],
            $data['check_in']
        ]);

        if ($stmtCheck->fetchColumn() > 0) {
            http_response_code(409); // 409 Conflict
            echo json_encode(['error' => '¡Esa habitación ya está ocupada en esas fechas!']);
            exit;
        }

        // Si está libre, la creamos
        $stmt = $pdo->prepare('INSERT INTO reservations (user_id, hotel_id, room_number, check_in, check_out, total_price) VALUES (?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $targetUserId, // Usamos el ID determinado arriba
            $data['hotel_id'],
            $data['room_number'],
            $data['check_in'],
            $data['check_out'],
            $data['total_price']
        ]);

        http_response_code(201);
        echo json_encode(['message' => 'Reserva creada', 'id' => $pdo->lastInsertId()]);
        break;


    // --- ELIMINAR RESERVA (Privado) ---
    // Captura URLs tipo: /api/reservations/5
    case preg_match('#^/api/reservations/(\d+)$#', $path, $matches) && $method === 'DELETE':
        $userToken = authenticate();
        $id = $matches[1]; // El número capturado
        $pdo = db();

        // SEGURIDAD: Solo puedes borrar tus propias reservas (o ser admin)
        if ($userToken->role !== 'admin') {
            $check = $pdo->prepare("SELECT id FROM reservations WHERE id = ? AND user_id = ?");
            $check->execute([$id, $userToken->sub]);
            if (!$check->fetch()) {
                http_response_code(403);
                echo json_encode(['error' => 'No autorizado']);
                exit;
            }
        }

        $stmt = $pdo->prepare('DELETE FROM reservations WHERE id = ?');
        $stmt->execute([$id]);
        echo json_encode(['message' => 'Reserva eliminada']);
        break;


    // --- EDITAR RESERVA (Privado) ---
    // Captura URLs tipo: /api/reservations/5
    case preg_match('#^/api/reservations/(\d+)$#', $path, $matches) && $method === 'PUT':
        $userToken = authenticate();
        $id = $matches[1];
        $data = json_decode(file_get_contents('php://input'), true);
        $pdo = db();

        // SEGURIDAD: Verificar propiedad
        if ($userToken->role !== 'admin') {
            $check = $pdo->prepare("SELECT id FROM reservations WHERE id = ? AND user_id = ?");
            $check->execute([$id, $userToken->sub]);
            if (!$check->fetch()) {
                http_response_code(403);
                echo json_encode(['error' => 'No autorizado']);
                exit;
            }
        }

        // VALIDACIÓN DE FECHAS (Si se actualiza alguna)
        if (isset($data['check_in']) || isset($data['check_out'])) {
            $stmtInfo = $pdo->prepare("SELECT check_in, check_out FROM reservations WHERE id = ?");
            $stmtInfo->execute([$id]);
            $currentRes = $stmtInfo->fetch();

            if ($currentRes) {
                $newCheckIn = $data['check_in'] ?? $currentRes['check_in'];
                $newCheckOut = $data['check_out'] ?? $currentRes['check_out'];

                if (strtotime($newCheckOut) <= strtotime($newCheckIn)) {
                    http_response_code(400);
                    echo json_encode(['error' => 'La fecha de salida debe ser posterior a la fecha de entrada']);
                    exit;
                }
            }
        }

        // Construir consulta SQL dinámica (solo actualizamos lo que nos envíen)
        $fields = [];
        $values = [];
        $allowed = ['room_number', 'check_in', 'check_out', 'total_price', 'hotel_id'];

        foreach ($data as $key => $value) {
            if (in_array($key, $allowed)) {
                $fields[] = "$key = ?";
                $values[] = $value;
            }
        }

        if (!empty($fields)) {
            $values[] = $id;
            $sql = "UPDATE reservations SET " . implode(', ', $fields) . " WHERE id = ?";
            $stmt = $pdo->prepare($sql);
            $stmt->execute($values);
            echo json_encode(['message' => 'Reserva actualizada']);
        } else {
            echo json_encode(['message' => 'Nada que actualizar']);
        }
        break;

    // ERROR 404 (Si no coincide ninguna ruta)
    default:
        http_response_code(404);
        echo json_encode(['error' => 'Endpoint no encontrado']);
        break;
}