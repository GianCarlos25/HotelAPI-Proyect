// ==========================================
// CONFIGURACIÓN INICIAL
// ==========================================
// La URL base de nuestra API (Backend)
const API_URL = "http://hotel.local/api";

// Intentamos recuperar el 'token' del almacenamiento del navegador (si ya hicimos login antes)
let token = localStorage.getItem("token");

// Variable para saber si estamos editando una reserva (guardará el ID) o creando una nueva (null)
let editingId = null;

// Si ya tenemos token guardado, saltamos la pantalla de login directamente al Dashboard
if (token) showDashboard();

// ==========================================
// 1. FUNCIONES DE AUTENTICACIÓN (Login/Registro)
// ==========================================

async function login() {
  // 1. Recoger datos del formulario HTML
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  // Feedback visual (deshabilitar botón para que no pulsen 2 veces)
  const btn = document.getElementById("login-btn");
  const originalText = btn.innerText;
  btn.innerText = "Cargando...";
  btn.disabled = true;

  try {
    // 2. Enviar petición POST a nuestra API PHP
    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    // 3. Si la respuesta es OK (200)
    if (res.ok) {
      // Guardamos el Token JWT en el almacenamiento local del navegador
      localStorage.setItem("token", data.token);
      token = data.token;
      // Mostramos la pantalla principal
      showDashboard();
    } else {
      // Si falló (ej: contraseña mal), mostramos el error
      document.getElementById("auth-error").innerText =
        data.error || "Error desconocido";
    }
  } catch (e) {
    document.getElementById("auth-error").innerText =
      "Error de conexión con el servidor.";
  } finally {
    // Restaurar botón
    btn.innerText = originalText;
    btn.disabled = false;
  }
}

async function register() {
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  if (!email || !password) {
    document.getElementById("auth-error").innerText =
      "Rellena todos los campos.";
    return;
  }

  const res = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();

  if (res.ok) {
    alert("¡Usuario creado con éxito! Ahora puedes iniciar sesión.");
    document.getElementById("auth-error").innerText = "";
  } else {
    document.getElementById("auth-error").innerText = data.error;
  }
}

function logout() {
  // Borrar el token y recargar la página para volver al inicio
  localStorage.removeItem("token");
  location.reload();
}

function showDashboard() {
  // Ocultar login, mostrar dashboard
  document.getElementById("auth-section").classList.add("hidden");
  document.getElementById("dashboard-section").classList.remove("hidden");

  // Pequeña animación visual
  document.getElementById("dashboard-section").animate(
    [
      { opacity: 0, transform: "translateY(20px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    { duration: 400, easing: "ease-out" }
  );

  // --- LÓGICA ADMIN ---
  // Comprobamos si el usuario es ADMIN descifrando el token
  const role = getRoleFromToken();
  if (role === "admin") {
    // 1. Cambiar título
    document.getElementById("reservations-title").innerText =
      "📜 Todas las Reservas (Admin)";
    // 2. Mostrar selector de usuarios
    document.getElementById("admin-user-container").classList.remove("hidden");
    // 3. Mostrar columna "Usuario" en la tabla
    document.getElementById("th-user").classList.remove("hidden");
    // 4. Cargar la lista de usuarios
    loadUsers();
  }

  // Cargar los datos iniciales
  loadHotels();
  loadReservations();
}

// Función auxiliar para leer el rol del Token JWT (sección intermedia del token)
function getRoleFromToken() {
  if (!token) return null;
  try {
    // El token tiene 3 partes separadas por puntos. La segunda es el payload (Base64).
    const payloadBase64 = token.split(".")[1];
    const payloadJson = atob(payloadBase64);
    const payload = JSON.parse(payloadJson);
    return payload.role;
  } catch (e) {
    return null;
  }
}

// ==========================================
// 2. FUNCIONES DE CARGA DE DATOS (Leer API)
// ==========================================

async function loadUsers() {
  try {
    const res = await fetch(`${API_URL}/users`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const users = await res.json();
    const select = document.getElementById("admin-user-selector");

    // Mantener la opción por defecto y añadir los usuarios
    select.innerHTML =
      '<option value="">-- Yo mismo (Mi usuario) --</option>' +
      users
        .map((u) => `<option value="${u.id}">${u.email} (${u.role})</option>`)
        .join("");
  } catch (e) {
    console.error("Error cargando usuarios", e);
  }
}

async function loadHotels() {
  try {
    // Petición GET para ver hoteles (es pública, no requiere token)
    const res = await fetch(`${API_URL}/hotels`);
    const hotels = await res.json();
    const container = document.getElementById("hotels-list");

    if (hotels.length === 0) {
      container.innerHTML = "<p>No hay hoteles disponibles.</p>";
      return;
    }

    // Generar HTML dinámicamente para cada hotel
    container.innerHTML = hotels
      .map(
        (h) => `
            <div class="card" onclick="selectHotel(${h.id}, '${h.name}', this)">
                <b>${h.name}</b>
                <small>📍 ${h.location}</small>
                <p style="margin:10px 0 0; font-size:0.9rem; color:#666;">${
                  h.description || "Sin descripción"
                }</p>
            </div>
        `
      )
      .join("");
  } catch (e) {
    console.error("Error cargando hoteles:", e);
  }
}

async function loadReservations() {
  // Petición GET protegida (necesita Token en la cabecera)
  const res = await fetch(`${API_URL}/reservations`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const reservations = await res.json();
  const tbody = document.getElementById("reservations-list");

  // Si el token caducó, la API devuelve error -> hacemos logout
  if (reservations.error) {
    logout();
    return;
  }

  if (reservations.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" class="text-center">No tienes reservas aún.</td></tr>';
    return;
  }

  const role = getRoleFromToken();

  // Dibujar la tabla de reservas
  tbody.innerHTML = reservations
    .map(
      (r) => `
        <tr>
            <!-- Si es Admin, mostramos el email del usuario. Si es User, esto no se ve o queda vacío -->
            ${
              role === "admin"
                ? `<td><small>${r.user_email || "Yo"}</small></td>`
                : ""
            } 
            
            <td class="fw-bold">${r.hotel_name}</td>
            <td><span class="badge">Hab #${r.room_number}</span></td>
            <td>${formatDate(r.check_in)}</td>
            <td>${formatDate(r.check_out)}</td>
            <td class="text-emerald">$${r.total_price}</td>
            <td class="actions-cell">
                <button class="btn-icon btn-edit" title="Editar Reserva"
                    onclick="startEdit(${r.id}, ${r.hotel_id}, '${
        r.hotel_name || "Hotel"
      }', ${r.room_number}, '${r.check_in}', '${r.check_out}')">
                    <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button class="btn-icon btn-delete" title="Eliminar Reserva" 
                    onclick="deleteReservation(${r.id})">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        </tr>
    `
    )
    .join("");
}

// ==========================================
// 3. ACCIONES (Crear, Editar, Borrar)
// ==========================================

async function createReservation() {
  // Si estamos en modo edición, redirigimos a la función de editar
  if (editingId) return updateReservation();

  const hotel_id = document.getElementById("selected-hotel-id").value;
  const room_number = document.getElementById("selected-room").value;
  const check_in = document.getElementById("check-in").value;
  const check_out = document.getElementById("check-out").value;

  // (Admin) Recogemos el usuario objetivo si existe el selector
  const adminSelector = document.getElementById("admin-user-selector");
  const target_user_id = adminSelector ? adminSelector.value : null;

  if (!hotel_id || !room_number || !check_in || !check_out) {
    showMsg("Por favor completa todos los campos.", "error");
    return;
  }

  // Petición POST para crear
  const res = await fetch(`${API_URL}/reservations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      hotel_id,
      room_number,
      check_in,
      check_out,
      total_price: 150, // Precio fijo de ejemplo
      target_user_id, // (Opcional) solo funciona si soy admin
    }),
  });

  const data = await res.json();

  if (res.ok) {
    showMsg("✅ " + data.message, "success");
    loadReservations(); // Recargar la tabla para ver la nueva reserva
  } else {
    showMsg("❌ " + data.error, "error");
  }
}

async function deleteReservation(id) {
  if (!confirm("¿Estás seguro de borrar esta reserva?")) return;

  // Petición DELETE
  const res = await fetch(`${API_URL}/reservations/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.ok) {
    loadReservations();
    showMsg("Reserva eliminada.", "success");
  } else {
    showMsg("Error al eliminar.", "error");
  }
}

// ==========================================
// 4. LÓGICA DE EDICIÓN
// ==========================================

// Prepara el formulario con los datos de la reserva seleccionada
function startEdit(id, hotelId, hotelName, roomNum, start, end) {
  editingId = id; // Marcamos que estamos editando este ID

  // Rellenamos el formulario visualmente
  document.getElementById("selected-hotel-id").value = hotelId;
  document.getElementById(
    "selected-hotel-name"
  ).innerHTML = `Editando reserva en <b>${hotelName}</b>`;
  selectRoom(roomNum);
  document.getElementById("check-in").value = start;
  document.getElementById("check-out").value = end;

  // Cambiamos el botón "Reservar" por "Guardar Cambios"
  const btn = document.getElementById("action-btn");
  btn.innerText = "💾 Guardar Cambios";
  btn.classList.add("btn-warning");

  document.getElementById("cancel-edit-btn").classList.remove("hidden");
  showMsg(`Editando reserva #${id}...`, "success");

  // Scroll arriba suave
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Envía los cambios al servidor (PUT)
async function updateReservation() {
  const hotel_id = document.getElementById("selected-hotel-id").value;
  const room_number = document.getElementById("selected-room").value;
  const check_in = document.getElementById("check-in").value;
  const check_out = document.getElementById("check-out").value;

  const res = await fetch(`${API_URL}/reservations/${editingId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      hotel_id,
      room_number,
      check_in,
      check_out,
      total_price: 150,
    }),
  });

  const data = await res.json();
  if (res.ok) {
    showMsg("¡Reserva actualizada con éxito!", "success");
    resetForm(); // Limpiar formulario
    loadReservations(); // Refrescar tabla
  } else {
    showMsg("Error: " + data.error, "error");
  }
}

// Limpia el formulario y vuelve al estado normal
function resetForm() {
  editingId = null;
  document.getElementById("check-in").value = "";
  document.getElementById("check-out").value = "";
  document.getElementById("selected-hotel-name").innerHTML =
    "1. Selecciona un hotel arriba";
  document.getElementById("res-msg").innerText = "";

  const btn = document.getElementById("action-btn");
  btn.innerText = "Reservar ($100/noche)";
  btn.classList.remove("btn-warning");

  document.getElementById("cancel-edit-btn").classList.add("hidden");

  // Deseleccionar habitaciones
  document
    .querySelectorAll(".room")
    .forEach((el) => el.classList.remove("selected"));
  document.getElementById("selected-room").value = "";

  // Limpiar selector admin
  const adminSelect = document.getElementById("admin-user-selector");
  if (adminSelect) adminSelect.value = "";
}

// ==========================================
// 5. AYUDANTES (Helpers visuales)
// ==========================================

function selectHotel(id, name, cardElement) {
  document.getElementById("selected-hotel-id").value = id;
  document.getElementById(
    "selected-hotel-name"
  ).innerHTML = `Hotel seleccionado: <b>${name}</b>`;

  // Resaltar visualmente la tarjeta seleccionada
  document.querySelectorAll(".card").forEach((c) => (c.style.borderColor = "")); // Reset
  if (cardElement) cardElement.style.borderColor = "var(--primary)";
}

function selectRoom(num) {
  document.getElementById("selected-room").value = num;
  document
    .querySelectorAll(".room")
    .forEach((el) => el.classList.remove("selected"));
  // Note: This relies on fixed 5 rooms.
  const roomEl = document.querySelector(`.room:nth-child(${num})`);
  if (roomEl) roomEl.classList.add("selected");
}

function showMsg(text, type) {
  const el = document.getElementById("res-msg");
  el.innerText = text;
  el.className = type === "error" ? "msg-error" : "msg-success";
}

function formatDate(dateStr) {
  return dateStr; // Se podría formatear más bonito si se quiere.
}
