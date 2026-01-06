# ⚠️ IMPORTANTE – LEER ANTES DE EJECUTAR

# 🏨 Hotel API Project

Proyecto educativo Full Stack que implementa un sistema de gestión de reservas hoteleras basado en una arquitectura cliente-servidor mediante API REST.

## 🏗️ Arquitectura del Sistema

El proyecto sigue una arquitectura desacoplada, separando la lógica de negocio de la interfaz de usuario:

- **Frontend (SPA)**: Implementado en `public/js/app.js`. Es una Single Page Application (SPA) que consume la API mediante peticiones asíncronas (`fetch`). Se encarga de la renderización dinámica del DOM y la gestión del estado del cliente.
- **Backend (API REST)**: Ubicado en `public/index.php`. Actúa como punto de entrada único (Front Controller). Procesa las peticiones HTTP, valida los datos, interactúa con la base de datos y devuelve respuestas en formato JSON.
- **Base de Datos (Persistencia)**: MySQL. Modelo relacional que almacena la información de usuarios, hoteles y reservas.

---

## 🚀 Instalación y Despliegue

### 1. Requisitos del Entorno

- **Servidor Web**: Apache (XAMPP/MAMP/LAMP).
- **Lenguaje**: PHP 7.4 o superior.
- **Base de Datos**: MySQL/MariaDB.
- **Gestor de Dependencias**: Composer.

### 2. Configuración de la Base de Datos

1.  Inicie los servicios de Apache y MySQL.
2.  Acceda a `phpMyAdmin` o su gestor de preferencia.
3.  Cree una base de datos llamada `hotel_api`.
4.  Ejecute el script `sql/schema.sql` para generar la estructura de tablas.
5.  Ejecute el script `sql/seed.sql` para poblar la base de datos con datos iniciales.

### 3. Configuración del Proyecto

1.  Instale las dependencias de PHP ejecutando en la raíz del proyecto:

    ```bash
    composer install
    ```

    _(Esto instalará `firebase/php-jwt` para la autenticación)._

2.  Configure las variables de entorno en el archivo `.env`.

    Cree un archivo llamado `.env` en la raíz del proyecto y pegue el siguiente contenido:

    ```ini
    # Configuración de Base de Datos
    DB_HOST=127.0.0.1 #El host de tu base de datos
    DB_PORT=3306 #El puerto de tu base de datos
    DB_NAME=hotel_api #El nombre de tu base de datos
    DB_USER= #El usuario de tu base de datos
    DB_PASS= #La contraseña de tu base de datos

    # Seguridad (Clave para firmar tokens)
    # Puede cambiar esto por cualquier frase larga y aleatoria
    JWT_SECRET=super_secret_key_12345
    ```

### 4. Ejecución

Acceda a la aplicación a través del navegador:

> **http://hotel.local/index.html**  
> _(Ajuste la URL según su configuración de VirtualHost o carpeta en htdocs)._

---

## 🔑 Credenciales de Acceso

El sistema implementa Control de Acceso Basado en Roles (RBAC).

| Rol       | Email              | Contraseña | Permisos                                                                                                       |
| :-------- | :----------------- | :--------- | :------------------------------------------------------------------------------------------------------------- |
| **User**  | `pepito@email.com` | `123456`   | Consultar hoteles, gestionar sus propias reservas.                                                             |
| **User**  | `ana@email.com`    | `123456`   | Consultar hoteles, gestionar sus propias reservas.                                                             |
| **Admin** | `admin@hotel.com`  | `123456`   | **Acceso total**. Visualización global de reservas, creación de reservas para terceros y filtrado de usuarios. |

---

## 📂 Estructura del Proyecto

- `docs/`: Documentación técnica y diagramas.
- `public/`: Directorio raíz del servidor web (Frontend y Entry Point).
  - `css/`: Hojas de estilo y diseño responsive.
  - `js/`: Lógica de cliente y comunicación con API.
  - `index.php`: Enrutador y controlador principal de la API.
- `src/`: Lógica de negocio del servidor (Controladores y helpers).
- `sql/`: Scripts DDL (Schema) y DML (Seed).
- `vendor/`: Dependencias de terceros (Composer).
- `.env`: Variables de entorno y configuración sensible.

---

## 🛠️ Stack Tecnológico

- **Backend**: PHP (Nativo, sin frameworks).
- **Frontend**: JavaScript (ES6+), HTML5, CSS3.
- **Base de Datos**: MySQL.
- **Seguridad**: JWT (JSON Web Tokens) para autenticación stateless.
- **Librerías**: `firebase/php-jwt` v6.0+.
