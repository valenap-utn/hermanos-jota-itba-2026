
# Mueblería Hermanos Jota

Proyecto de e-commerce desarrollado como parte de la formación Full Stack Developer del ITBA. 

La aplicación permite explorar un catálogo de muebles, consultar detalles, filtrar productos, gestionar un carrito de compras, realizar pedidos y consultar el historial de compras.

Cuenta con un sistema de autenticación y autorización basado en roles, que permite a los administradores gestionar productos, categorías y consultar los pedidos realizados.

El sistema integra un frontend desarrollado en React con una API REST desarrollada en Node.js y Express, utilizando MongoDB para la persistencia de datos y Cloudinary para el almacenamiento de imágenes.

---

## Indice

- [Estructura del repositorio](#estructura-del-repositorio)
- [Arquitectura del sistema](#arquitectura-del-sistema)
- [Tecnologías principales](#tecnologías-principales)
- [Requisitos previos](#requisitos-previos)
- [Instalación y ejecución local](#instalación-y-ejecución-local)
- [API REST](#api-rest)
- [Autenticación del frontend](#autenticación-del-frontend)
- [Datos iniciales (seed)](#datos-iniciales-seed)
- [Testing del backend](#testing-del-backend)
- [Testing del frontend](#testing-del-frontend)
- [Despliegue](#despliegue)
- [Seguridad y configuración](#seguridad-y-configuración)
- [Integrantes](#integrantes)

---

## Estructura del repositorio

```text
/
├── client/        # Frontend React
├── backend/       # Backend Node.js, Express y MongoDB
│   ├── src/       # Código fuente del servidor
│   └── tests/     # Pruebas unitarias y de integración
├── entrega-1/     # Material de los primeros sprints
├── docs/          # Documentación complementaria
└── README.md
```

El frontend y el backend se desarrollan en directorios separados. El cliente consume la API HTTP disponible bajo el prefijo `/api`.

## Arquitectura del sistema

El proyecto utiliza una arquitectura cliente-servidor, con separación de responsabilidades entre el frontend, el backend y la persistencia de datos.

El frontend se comunica con el backend mediante una API REST, intercambiando datos en formato JSON y utilizando JWT para autenticar las solicitudes protegidas.

```mermaid
flowchart TD
    U[Usuario] --> F[Frontend - React]
    F <-->|API REST / JSON / JWT| B[Backend - Node.js y Express]
    B <--> M[(MongoDB)]
    B <--> C[Cloudinary]
```

### Frontend

- **Vistas y componentes:** presentación de la interfaz e interacción con el usuario.
- **Contextos:** gestión global del estado de autenticación y del carrito mediante `AuthContext` y `CartContext`.
- **Servicios:** comunicación con la API REST mediante `apiClient`.
- **Esquemas:** validación de formularios mediante Zod.
- **Rutas protegidas:** control de acceso a las funcionalidades según la autenticación y el rol del usuario.

### Backend

- **Routes:** definición de los endpoints de la API REST.
- **Middlewares:** autenticación, autorización, subida de archivos y manejo de errores.
- **Controllers:** procesamiento de solicitudes y lógica de negocio.
- **Models:** definición de los modelos de datos, validaciones y persistencia mediante Mongoose.

### Servicios externos

- **MongoDB:** persistencia de usuarios, productos, categorías y pedidos.
- **Cloudinary:** almacenamiento de imágenes de productos.

## Tecnologías principales

- **Frontend:** React 19, React Router, JavaScript, CSS, Bootstrap, React Hook Form, Zod y `@hookform/resolvers`.
- **Backend:** Node.js, Express 5, Mongoose, MongoDB, Multer y Cloudinary.
- **Comunicación:** API REST, JSON, `fetch` y CORS.
- **Persistencia:** MongoDB (se puede configurar MongoDB Atlas mediante la cadena de conexión).
- **Autenticación:** bcrypt, JSON Web Tokens (JWT), React Context API y localStorage.
- **Testing del frontend:** Jest, React Testing Library, Testing Library User Event y Jest DOM.
- **Testing del backend:** Jest, Supertest y MongoDB Memory Server.

## Requisitos previos

- Node.js y npm instalados.
- Una base de datos MongoDB accesible (local o MongoDB Atlas).
- Credenciales de Cloudinary para subir imágenes de productos.

## Instalación y ejecución local

Clonar el repositorio y abrir **dos terminales**, una para cada aplicación.

### 1. Backend (`/backend`)

```bash
cd backend
npm install
```

Crear `backend/.env` a partir de `backend/.env.example` y completar las variables con los datos del entorno propio:

```dotenv
PORT=3001
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/hermanos-jota?retryWrites=true&w=majority
MAX_PRODUCTOS=25
CLOUDINARY_CLOUD_NAME=tu_cloud_name
CLOUDINARY_API_KEY=tu_api_key
CLOUDINARY_API_SECRET=tu_api_secret
JWT_SECRET=
JWT_EXPIRES_IN=1h
ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=
DEMO_USER_PASSWORD=
NODE_ENV=development
```

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto HTTP del servidor; por defecto `3001`. |
| `MONGODB_URI` | Cadena de conexión a MongoDB. |
| `MAX_PRODUCTOS` | Límite de productos del catálogo; por defecto `25`. |
| `CLOUDINARY_CLOUD_NAME` | Nombre de la cuenta Cloudinary. |
| `CLOUDINARY_API_KEY` | Clave de API de Cloudinary. |
| `CLOUDINARY_API_SECRET` | Secreto de API de Cloudinary. |
| `JWT_SECRET` | Clave secreta hexadecimal de 64 caracteres utilizada para firmar y verificar los JWT. Obligatoria para iniciar el servidor. |
| `JWT_EXPIRES_IN` | Duración de los JWT; por defecto `1h`. |
| `ADMIN_NAME` | Nombre del administrador que se desea crear mediante el seed. |
| `ADMIN_EMAIL` | Email del administrador que se desea crear mediante el seed. |
| `ADMIN_PASSWORD` | Contraseña del administrador que se desea crear mediante el seed. |
| `DEMO_USER_PASSWORD` | Contraseña utilizada para crear los usuarios de demostración. Requerida únicamente para ejecutar el seed demo. |
| `NODE_ENV` | Entorno de ejecución de la aplicación (`development` o `production`). |

#### Generación de la clave secreta JWT

Ejecutar el siguiente comando para generar una clave aleatoria de 32 bytes representada mediante 64 caracteres hexadecimales:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copiar el resultado en la variable `JWT_SECRET` del archivo `.env`.

La duración del token puede configurarse mediante `JWT_EXPIRES_IN`, utilizando valores como `30s`, `15m`, `1h` o `7d`.

Las variables `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` son necesarias únicamente para ejecutar el seed del administrador.

#### Iniciar el servidor

```bash
npm start
```

Para desarrollo con reinicio automático:

```bash
npm run dev
```

Por defecto, la API queda disponible en `http://localhost:3001/api`.

> El servidor valida la configuración JWT e intenta conectarse a MongoDB antes de comenzar a escuchar peticiones. Si la configuración JWT es inválida o falla la conexión con MongoDB, el servidor no inicia.

### 2. Frontend (`/client`)

En otra terminal, desde la raíz del repositorio:

```bash
cd client
npm install
npm start
```

La aplicación de desarrollo se abre normalmente en `http://localhost:3000`.

El frontend debe poder comunicarse con la API. Opcionalmente, se puede configurar `client/.env` a partir de `client/.env.example`:

```dotenv
REACT_APP_API_URL=http://localhost:3001/api
```

| Variable | Uso |
| --- | --- |
| `REACT_APP_API_URL` | URL base de la API. Por defecto es `http://localhost:3001/api` en desarrollo y `/api` relativo en producción. Si el frontend se despliega por separado en Vercel o Netlify, configurar esta variable en el hosting con la URL de Render (ej. `https://tu-api.onrender.com/api`). |

El código del backend permite peticiones CORS mediante `cors()` sin una lista de orígenes restringidos.

Para generar una compilación de producción del frontend:

```bash
cd client
npm run build
```

## API REST

**URL base local:** `http://localhost:3001/api`

Las rutas de la API se encuentran organizadas por funcionalidad en el directorio `backend/src/routes/`.

| Método | Ruta | Descripción | Acceso |
| --- | --- | --- | --- |
| `GET` | `/api/healthcheck` | Comprobar disponibilidad del servicio. | Público |
| `POST` | `/api/auth/register` | Registrar un usuario con rol CLIENTE. | Público |
| `POST` | `/api/auth/login` | Autenticar un usuario y obtener un JWT. | Público |
| `GET` | `/api/auth/me` | Obtener los datos del usuario autenticado. | Autenticado |
| `GET` | `/api/productos` | Listar productos, con filtros y paginación opcional. | Público |
| `GET` | `/api/productos/:id` | Obtener un producto por su identificador. | Público |
| `POST` | `/api/productos` | Crear un producto. | ADMIN |
| `PUT` | `/api/productos/:id` | Modificar un producto existente. | ADMIN |
| `DELETE` | `/api/productos/:id` | Eliminar un producto existente. | ADMIN |
| `GET` | `/api/categorias` | Listar las categorías disponibles. | Público |
| `POST` | `/api/categorias` | Crear una categoría. | ADMIN |
| `DELETE` | `/api/categorias/:id` | Eliminar una categoría. | ADMIN |
| `POST` | `/api/uploads/productos` | Subir una imagen de producto a Cloudinary. | ADMIN |
| `POST` | `/api/pedidos` | Crear un pedido a partir de los productos seleccionados. | Autenticado |
| `GET` | `/api/pedidos` | Consultar el historial de pedidos propios. | Autenticado |
| `GET` | `/api/pedidos/:id` | Consultar el detalle de un pedido. | Propietario o ADMIN |
| `GET` | `/api/pedidos/admin` | Consultar los pedidos de todos los usuarios. | ADMIN |

Las rutas protegidas requieren enviar un JWT válido mediante el encabezado `Authorization: Bearer <JWT>`.

Las operaciones administrativas requieren adicionalmente que el usuario tenga el rol `ADMIN`.

### Autenticación de usuarios

El backend implementa autenticación mediante JWT y almacenamiento seguro de contraseñas mediante bcrypt.

#### Roles de usuario

| Rol | Descripción |
| --- | --- |
| `CLIENTE` | Rol asignado automáticamente a los usuarios registrados mediante la API pública. |
| `ADMIN` | Rol asignado a los administradores creados mediante el seed correspondiente. |

El registro público no permite crear usuarios con rol `ADMIN`, independientemente del rol enviado en el cuerpo de la solicitud.

La autenticación y la autorización por roles se encuentran integradas tanto en el frontend como en el backend.

El backend utiliza middlewares para verificar la identidad del usuario mediante JWT y controlar los permisos según su rol.

Las operaciones de creación, modificación y eliminación de productos, la gestión de categorías y la subida de imágenes están reservadas a usuarios con rol `ADMIN`.

Los usuarios autenticados pueden realizar pedidos y consultar sus propias compras. Los administradores pueden consultar los pedidos de todos los usuarios.

#### Registro de usuarios

```http
POST /api/auth/register
```

El endpoint recibe un cuerpo JSON con los siguientes campos:

| Campo | Descripción |
| --- | --- |
| `nombre` | Obligatorio, entre 3 y 100 caracteres. |
| `email` | Obligatorio, único y con formato de correo electrónico válido. |
| `password` | Obligatorio, con un mínimo de 8 caracteres y un máximo de 72 bytes. |

El email se normaliza eliminando espacios en los extremos y convirtiéndolo a minúsculas.

Las contraseñas se almacenan mediante bcrypt con un factor de costo de 12. La contraseña original y su hash no se incluyen en las respuestas de la API.

Ejemplo:

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{
    "nombre": "Usuario Ejemplo",
    "email": "usuario@example.com",
    "password": "PasswordEjemplo123"
  }'
```

Respuestas posibles:

| Código HTTP | Descripción |
| --- | --- |
| `201 Created` | Usuario registrado correctamente. |
| `400 Bad Request` | Datos ausentes o inválidos. |
| `409 Conflict` | El email ya está registrado. |

#### Inicio de sesión

```http
POST /api/auth/login
```

El endpoint recibe el email y la contraseña del usuario. Si las credenciales son válidas, devuelve un JWT firmado mediante el algoritmo HS256 y los datos públicos del usuario.

Ejemplo:

```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "usuario@example.com",
    "password": "PasswordEjemplo123"
  }'
```

Ejemplo ilustrativo de respuesta:

```json
{
  "status": "success",
  "data": {
    "token": "<JWT>",
    "usuario": {
      "_id": "<id-del-usuario>",
      "nombre": "Usuario Ejemplo",
      "email": "usuario@example.com",
      "rol": "CLIENTE"
    }
  }
}
```

Respuestas posibles:

| Código HTTP | Descripción |
| --- | --- |
| `200 OK` | Autenticación exitosa. |
| `400 Bad Request` | Datos ausentes o inválidos. |
| `401 Unauthorized` | Credenciales inválidas. |

El mensaje de credenciales inválidas es el mismo tanto para un email inexistente como para una contraseña incorrecta.

#### Obtener el usuario autenticado

```http
GET /api/auth/me
```

El endpoint requiere enviar el JWT mediante el encabezado HTTP `Authorization`, utilizando el esquema Bearer.

```http
Authorization: Bearer <JWT>
```

Ejemplo:

```bash
curl http://localhost:3001/api/auth/me \
  -H 'Authorization: Bearer <JWT>'
```

Reemplazar `<JWT>` por el token obtenido durante el inicio de sesión.

El middleware de autenticación verifica la firma, la expiración y el identificador del usuario incluido en el token. También consulta MongoDB para comprobar que el usuario continúa existiendo y obtener sus datos actuales.

Respuestas posibles:

| Código HTTP | Descripción |
| --- | --- |
| `200 OK` | Devuelve los datos públicos del usuario autenticado. |
| `401 Unauthorized` | Token ausente, inválido, expirado o correspondiente a un usuario inexistente. |

### Consultar productos

```http
GET /api/productos
```

Parámetros de consulta admitidos:

| Parámetro | Descripción |
| --- | --- |
| `categoria` | Filtra por nombre de categoría; `todos` no aplica filtro. |
| `busqueda` | Busca coincidencias en nombre y descripción. |
| `search` | Alias de `busqueda`. |
| `page` | Número de página, desde 1. |
| `limit` | Cantidad de resultados por página. |

Ejemplo:

```http
GET /api/productos?categoria=Sillas&busqueda=madera&page=1&limit=12
```

La paginación es **opcional**: se activa cuando se envía `page` o `limit`. En ese caso, la respuesta incluye metadatos de paginación (`total`, `page`, `limit` y `totalPages`). Sin esos parámetros se devuelve la lista completa de productos que coinciden con los filtros.

### Consultar un producto

```http
GET /api/productos/:id
```

Reemplazar `:id` por un identificador MongoDB válido de 24 caracteres hexadecimales. Un ID inválido produce un error de solicitud; uno válido pero inexistente produce un error de recurso no encontrado.

### Crear un producto

```http
POST /api/productos
```

El endpoint acepta `multipart/form-data`, incluido un archivo opcional en el campo **`imagen`**. Al crear un producto debe proporcionarse una imagen, ya sea mediante ese archivo o mediante el campo `imagenUrl` con una URL admitida.

Campos principales:

| Campo | Descripción |
| --- | --- |
| `nombre` | Nombre del producto; obligatorio. |
| `descripcion` | Descripción; obligatoria. |
| `precio` | Número mayor o igual a cero; obligatorio. |
| `stock` | Cantidad disponible; por defecto cero si no se proporciona. |
| `categoria` | Nombre de la categoría. |
| `imagen` | Archivo de imagen para subir a Cloudinary. |
| `imagenUrl` | Alternativa al archivo, sujeta a validación de origen. |
| `materiales`, `medidas` | Información adicional del producto. |
| `destacado`, `especificaciones` | Datos adicionales del catálogo. |

Ejemplo con `curl` (reemplazar la ruta de la imagen por una existente):

```bash
curl -X POST http://localhost:3001/api/productos \
  -H 'Authorization: Bearer <JWT_ADMIN>' \
  -F 'nombre=Silla de madera' \
  -F 'descripcion=Silla para comedor' \
  -F 'precio=120000' \
  -F 'stock=5' \
  -F 'categoria=Sillas' \
  -F 'imagen=@./foto.jpg'
```
Reemplazar `<JWT_ADMIN>` por el token obtenido al iniciar sesión con un usuario de rol `ADMIN`.

La API valida que `imagenUrl`, si se envía, corresponda al Cloudinary configurado para el proyecto o a una ruta local bajo `/assets/`. La creación está limitada por `MAX_PRODUCTOS`.

### Actualizar un producto

```http
PUT /api/productos/:id
```

Admite `multipart/form-data`, incluyendo un archivo nuevo en el campo `imagen`, o campos de actualización en el cuerpo de la solicitud. Si se envía `imagenUrl`, también se valida su origen.

Esta operación requiere autenticación mediante JWT y rol `ADMIN`.

### Eliminar un producto

```http
DELETE /api/productos/:id
```

Elimina el producto identificado por `:id`. Verificar el identificador antes de ejecutar la operación.

Esta operación requiere autenticación mediante JWT y rol `ADMIN`.

### Categorías y subida de imágenes

El backend también expone rutas bajo `/api/categorias` y `/api/uploads`. Las operaciones de productos integran la resolución de categorías y la subida de imágenes, por lo que el formulario de creación puede utilizar una sola solicitud a `POST /api/productos`.

### Gestión de pedidos

El sistema permite finalizar una compra desde el carrito mediante el endpoint `POST /api/pedidos`.

El backend se encarga de:

- Validar la autenticación del usuario.
- Verificar la existencia de los productos.
- Validar las cantidades solicitadas y el stock disponible.
- Calcular los precios, subtotales y total del pedido en el servidor.
- Descontar el stock de los productos.
- Persistir el pedido en MongoDB.
- Intentar revertir los descuentos de stock realizados si ocurre un error durante la creación del pedido.

Los usuarios autenticados pueden consultar su historial de pedidos y acceder al detalle de sus compras. Los administradores pueden consultar los pedidos de todos los usuarios.


## Autenticación del frontend

El frontend implementa el registro, inicio de sesión, persistencia y cierre de sesión de usuarios mediante React Context API y los endpoints de autenticación del backend.

### Rutas de autenticación

| Ruta | Descripción |
| --- | --- |
| `/registro` | Formulario de registro de nuevos usuarios. |
| `/login` | Formulario de inicio de sesión. |

Ambos formularios utilizan un componente reutilizable (`AuthForm`) y validaciones mediante React Hook Form y Zod.

### Organización del módulo

```text
client/src/
├── components/
│   ├── AuthForm/
│   └── MenuCuenta/
├── context/
│   └── AuthContext.jsx
├── schemas/
│   └── authSchema.js
├── services/
│   └── authService.js
├── utils/
│   └── authStorage.js
└── vistas/
    ├── Login/
    └── Registro/
```

- `AuthForm`: componente reutilizable para los formularios de registro e inicio de sesión.
- `MenuCuenta`: interfaz de acceso a la cuenta, información del usuario, cierre de sesión y manejo de advertencias.
- `AuthContext`: gestión global del estado de autenticación.
- `authSchema`: esquemas de validación de los formularios.
- `authService`: comunicación con los endpoints de autenticación mediante `apiClient`.
- `authStorage`: gestión del almacenamiento local del JWT.

### Estado global de autenticación

El componente `AuthProvider` proporciona el estado de autenticación a toda la aplicación mediante el hook `useAuth()`.

| Propiedad o método | Descripción |
| --- | --- |
| `usuario` | Datos del usuario autenticado o `null`. |
| `token` | JWT de la sesión activa o `null`. |
| `isAuthenticated` | Indica si existe una sesión autenticada. |
| `cargandoSesion` | Indica si se está recuperando una sesión almacenada. |
| `errorSesion` | Información sobre errores de recuperación, persistencia o eliminación de sesión. |
| `iniciarSesion(usuario, token)` | Actualiza el estado global y almacena el JWT. |
| `cerrarSesion()` | Elimina el estado de autenticación e intenta eliminar el JWT almacenado. |
| `restaurarSesion()` | Valida el token almacenado y recupera los datos del usuario. |

### Flujo de registro

1. El usuario completa el formulario de registro.
2. Se validan los datos y la coincidencia de las contraseñas.
3. Se envía la solicitud a `POST /api/auth/register`.
4. Si el registro es exitoso, se muestra una notificación y se redirige al usuario a `/login`.
5. Si ocurre un error, se informa mediante el formulario.

El registro no inicia sesión automáticamente.

### Flujo de inicio de sesión

1. El usuario ingresa su email y contraseña.
2. Se validan los datos del formulario.
3. Se envía la solicitud a `POST /api/auth/login`.
4. El backend devuelve el JWT y los datos públicos del usuario.
5. `AuthContext` actualiza el estado global y almacena el token.
6. Se muestra una notificación de bienvenida y se redirige al usuario a la ruta solicitada previamente, si corresponde. En caso contrario, se redirige al inicio.

El menú de cuenta del encabezado se actualiza automáticamente según el estado de autenticación.

### Persistencia y recuperación de sesión

El JWT se almacena en `localStorage` utilizando la clave `hermanosJotaAuthToken`.

Al iniciar la aplicación o recargar la página, `AuthProvider` verifica si existe un token almacenado. Si existe, realiza una solicitud a `GET /api/auth/me` para validar la sesión y recuperar los datos actuales del usuario.

Los datos del usuario y su rol no se almacenan en `localStorage`.

Durante la recuperación se muestra un indicador no interactivo en el acceso a la cuenta.

El contexto contempla las siguientes situaciones:

| Situación | Comportamiento |
| --- | --- |
| Token válido | Recupera la sesión y los datos del usuario. |
| Token inválido o expirado | Intenta eliminar el token almacenado y mantiene la sesión cerrada. |
| Error de conexión o del servidor | Conserva el token y permite reintentar la recuperación. |
| Error al almacenar el token | Mantiene la sesión activa en memoria e informa que no pudo persistirse. |
| Error al eliminar el token | Limpia el estado en memoria, informa el problema y permite reintentar la eliminación. |

Las operaciones asíncronas de recuperación incluyen un mecanismo de invalidación para evitar que una respuesta anterior sobrescriba una sesión nueva o restaure una sesión después del logout.

### Cierre de sesión

El usuario puede cerrar sesión desde el menú de cuenta disponible en el encabezado, tanto en desktop como en dispositivos móviles.

El cierre de sesión realiza las siguientes operaciones:

1. Invalida las operaciones pendientes de recuperación.
2. Intenta eliminar el JWT almacenado en `localStorage`.
3. Limpia los datos de autenticación del contexto.
4. Actualiza la interfaz.
5. Muestra una notificación de éxito o error.
6. Redirige al usuario al inicio.

Si falla la eliminación del token, la interfaz informa que la sesión podría recuperarse al recargar la página y permite reintentar el cierre.

### Rutas protegidas y autorización

El frontend utiliza el componente `ProtectedRoute` para controlar el acceso a las vistas que requieren autenticación o un rol específico.

| Ruta | Acceso |
| --- | --- |
| `/perfil` | Autenticado |
| `/mis-pedidos` | Autenticado |
| `/mis-pedidos/:id` | Autenticado |
| `/admin/pedidos` | ADMIN |
| `/admin/crear-producto` | ADMIN |
| `/admin/editar-producto/:id` | ADMIN |

El componente contempla las siguientes situaciones:

- Si se está recuperando la sesión, muestra un indicador de carga.
- Si el usuario no está autenticado, lo redirige a `/login`.
- Si el usuario inicia sesión correctamente, puede regresar a la ruta solicitada originalmente.
- Si el usuario no cuenta con el rol requerido, muestra una pantalla de acceso restringido.
- Si ocurre un error al recuperar la sesión, permite reintentar la operación.

La protección de rutas del frontend complementa los controles de autenticación y autorización implementados en el backend.

### Manejo centralizado de solicitudes HTTP

El módulo `apiClient` centraliza la comunicación con la API REST mediante la función `apiFetch`.

Sus principales responsabilidades son:

- Incorporar automáticamente el JWT mediante el encabezado `Authorization: Bearer <JWT>`, cuando corresponde.
- Serializar los cuerpos de las solicitudes JSON.
- Procesar las respuestas y errores del backend.
- Detectar respuestas HTTP `401 Unauthorized` en solicitudes autenticadas.
- Notificar al contexto de autenticación cuando una sesión deja de ser válida.

Ante una sesión expirada, el frontend actualiza el estado de autenticación e informa al usuario que debe iniciar sesión nuevamente.

## Datos iniciales (seed)

### Productos y categorías

Desde `backend/`:

```bash
npm run seed
```

El seed utiliza una estrategia de actualización/inserción (*upsert*) para conservar productos ya creados. También crea categorías.

Para ejecutar el modo destructivo de reinicialización:

```bash
npm run seed:reset
```

**Atención:** `seed:reset` puede eliminar datos existentes. Utilizarlo solamente en un entorno donde sea aceptable reiniciar los datos.

### Usuario administrador

El proyecto dispone de un seed independiente para crear usuarios con rol `ADMIN`.

Completar las siguientes variables en `backend/.env`:

```dotenv
ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

La contraseña debe cumplir los mismos requisitos que una contraseña de registro público.

Desde `backend/`, ejecutar:

```bash
npm run seed:admin
```

El comportamiento del script es el siguiente:

- Si el email no existe, crea un usuario con rol `ADMIN` y almacena su contraseña mediante bcrypt.
- Si ya existe un administrador con ese email, no crea un duplicado ni modifica sus datos.
- Si el email pertenece a un usuario con rol `CLIENTE`, rechaza la operación.
- Si faltan variables obligatorias o los datos son inválidos, informa el error y finaliza con un código de salida distinto de cero.

El seed del administrador es idempotente y no elimina usuarios existentes.

Una vez creado el administrador, puede autenticarse mediante `POST /api/auth/login`.

**Importante:** verificar la variable `MONGODB_URI` antes de ejecutar cualquier seed, ya que determina la base de datos sobre la que se realizará la operación.

### Usuarios y pedidos de demostración

El proyecto dispone de un seed de demostración para facilitar las pruebas de los flujos de compra, historial de pedidos y administración.

Antes de ejecutarlo, es necesario contar con productos cargados en la base de datos y configurar la siguiente variable en `backend/.env`:

```dotenv
DEMO_USER_PASSWORD=
```

La contraseña debe tener un mínimo de 8 caracteres y un máximo de 72 bytes.

Desde `backend/`, ejecutar:

```bash
npm run seed:demo
```

El script genera tres usuarios con rol `CLIENTE` y 13 pedidos de ejemplo distribuidos entre ellos.

| Usuario | Email |
| --- | --- |
| Sofía Navarro | `sofia.demo@example.com` |
| Lucas Fernández | `lucas.demo@example.com` |
| Martina Quiroga | `martina.demo@example.com` |

Los usuarios nuevos se crean utilizando la contraseña configurada en `DEMO_USER_PASSWORD`.

Los pedidos incluyen diferentes fechas, productos, cantidades y estados, lo que permite probar la visualización, los filtros, la paginación y los controles de acceso.

Para reinicializar los pedidos de los usuarios de demostración:

```bash
npm run seed:demo:reset
```

**Atención:** el modo reset elimina los pedidos existentes de los usuarios de demostración antes de generar los nuevos.

Por seguridad, el seed demo está bloqueado por defecto en entornos de producción.

## Testing del backend

El backend utiliza Jest como framework de testing, Supertest para realizar solicitudes HTTP sobre la aplicación Express y MongoDB Memory Server para las pruebas que requieren persistencia.

### Organización de las pruebas

```text
backend/
├── jest.config.js
└── tests/
    ├── setup.js
    ├── helpers/
    │   ├── testDb.js
    │   └── userFactory.js
    ├── unit/
    │   ├── authMiddleware.test.js
    │   ├── db.test.js
    │   ├── jwt.test.js
    │   ├── order.test.js
    │   ├── product.test.js
    │   ├── productosController.test.js
    │   └── user.test.js
    └── integration/
        ├── auth.test.js
        ├── pedidos.test.js
        ├── rutasProtegidas.test.js
        ├── seedAdmin.test.js
        └── seedDemo.test.js
```

El backend cuenta con 12 archivos de pruebas automatizadas, distribuidos en 7 suites unitarias y 5 suites de integración.

- **Pruebas unitarias:** verifican los modelos de usuarios, productos y pedidos, la configuración JWT, la conexión a la base de datos, los middlewares de autenticación y el controlador de productos.
- **Pruebas de integración:** verifican los endpoints de autenticación, los controles de acceso a rutas protegidas y la gestión de pedidos.
- **Pruebas de los seeds:** verifican la creación del administrador y la generación de usuarios y pedidos de demostración.

### Ejecutar las pruebas

Desde `backend/`:

```bash
npm test
```

Para ejecutar las pruebas en modo observación:

```bash
npm run test:watch
```

Para ejecutar un archivo específico:

```bash
npm test -- tests/integration/auth.test.js
```

### Cobertura de código

Para generar un reporte de cobertura:

```bash
npm run test:coverage
```

Jest muestra un resumen en la terminal y genera un reporte HTML en:

```text
backend/coverage/index.html
```

El reporte incluye cobertura de sentencias, ramas, funciones y líneas de código.

La configuración de cobertura excluye el archivo de inicio del servidor y los scripts del directorio `src/scripts/`. El seed del administrador cuenta con pruebas de integración, aunque no aparece en el reporte de cobertura.

### Aislamiento del entorno de testing

Las pruebas de integración utilizan una instancia temporal de MongoDB creada mediante MongoDB Memory Server, independiente de la base de datos de desarrollo o producción.

Los datos de prueba se eliminan entre ejecuciones individuales y la instancia temporal se detiene al finalizar la suite.

Las pruebas de autenticación utilizan claves JWT y credenciales ficticias generadas o definidas exclusivamente para testing.

No es necesario configurar una conexión a MongoDB Atlas para ejecutar estas pruebas.

MongoDB Memory Server puede necesitar descargar el binario de MongoDB durante la primera ejecución, por lo que esta puede demorar más que las siguientes.

## Testing del frontend

El frontend utiliza Jest y React Testing Library para verificar el comportamiento de los componentes, contextos, servicios y utilidades.

### Organización de las pruebas

Las pruebas se encuentran junto a los archivos correspondientes dentro de `client/src/`.

```text
client/src/
├── components/
│   ├── AuthForm/
│   │   └── AuthForm.test.jsx
│   ├── ContactForm/
│   │   └── ContactForm.test.jsx
│   ├── MenuCuenta/
│   │   └── MenuCuenta.test.jsx
│   ├── Paginacion/
│   │   └── Paginacion.test.jsx
│   ├── ProductoForm/
│   │   └── ProductoForm.test.jsx
│   └── ProtectedRoute/
│       └── ProtectedRoute.test.jsx
├── context/
│   ├── AuthContext.test.jsx
│   └── CartContext.test.jsx
├── schemas/
│   ├── authSchema.test.js
│   └── __tests__/
│       └── productoSchema.test.js
├── services/
│   ├── apiClient.test.js
│   ├── authService.test.js
│   └── pedidosService.test.js
├── utils/
│   └── authStorage.test.js
└── vistas/
    ├── AdminPedidos/
    │   └── AdminPedidos.test.jsx
    ├── Carrito/
    │   └── Carrito.test.jsx
    ├── DetalleProducto/
    │   └── DetalleProducto.test.jsx
    ├── Login/
    │   └── Login.test.jsx
    ├── MisPedidos/
    │   ├── DetallePedido.test.jsx
    │   └── MisPedidos.test.jsx
    ├── Perfil/
    │   └── Perfil.test.jsx
    ├── Productos/
    │   └── ListaProductos.test.jsx
    └── Registro/
        └── Registro.test.jsx
```

Las pruebas automatizadas del frontend abarcan las siguientes funcionalidades:

- Validación de formularios de registro e inicio de sesión.
- Comunicación con los servicios de autenticación.
- Persistencia, recuperación y cierre de sesión.
- Manejo de errores de conexión y almacenamiento.
- Protección de rutas y autorización por roles.
- Manejo centralizado de solicitudes HTTP y respuestas 401.
- Visualización, búsqueda y paginación de productos.
- Visualización del detalle de productos.
- Formularios de productos y contacto.
- Gestión del estado global del carrito.
- Finalización de compra y manejo de errores de pedido.
- Consulta del historial y detalle de pedidos.
- Visualización del perfil del usuario.
- Administración de pedidos.
- Notificaciones y redirecciones.

### Ejecutar las pruebas

Desde `client/`, ejecutar todas las pruebas:

```bash
npm test -- --watchAll=false --runInBand
```

Para ejecutar las pruebas en modo observación:

```bash
npm test
```

Para ejecutar las pruebas de un módulo específico:

```bash
npm test -- --watchAll=false --runInBand --testPathPattern=AuthContext
```

### Cobertura de código

Para generar un reporte de cobertura global:

```bash
npm test -- --watchAll=false --runInBand --coverage
```

Para obtener la cobertura de un archivo específico:

```bash
npm test -- --watchAll=false --runInBand \
  --testPathPattern=AuthContext \
  --coverage \
  --collectCoverageFrom=src/context/AuthContext.jsx
```

El reporte HTML se genera en:

```text
client/coverage/index.html
```

El reporte incluye cobertura de sentencias, ramas, funciones y líneas de código.

### Aislamiento del entorno de testing

Las pruebas utilizan credenciales, usuarios y tokens ficticios. Los servicios externos se simulan mediante mocks, por lo que no es necesario iniciar el backend ni disponer de una conexión a MongoDB.

Las pruebas de persistencia utilizan el almacenamiento local del entorno de testing, limpiándolo entre ejecuciones para evitar dependencias entre casos.

Las pruebas de componentes simulan las funciones de navegación de React Router cuando corresponde. No sustituyen las pruebas de navegación real ni las verificaciones manuales de integración Full Stack.

## Despliegue

La aplicación se encuentra distribuida en diferentes servicios en la nube, separando el frontend, el backend, la persistencia de datos y el almacenamiento de imágenes.

### Infraestructura

| Componente | Plataforma |
| --- | --- |
| Frontend | Vercel |
| Backend | Render |
| Base de datos | MongoDB Atlas |
| Almacenamiento de imágenes | Cloudinary |

### URLs públicas

| Servicio | URL pública |
| --- | --- |
| Frontend | https://hermanos-jota-itba-2026.vercel.app/ |
| Backend / API | https://hermanos-jota-itba-2026.onrender.com/api |
| Health Check | https://hermanos-jota-itba-2026.onrender.com/api/healthcheck |

### Configuración del backend en Render

La configuración documentada para el despliegue del backend utiliza los siguientes comandos desde la raíz del repositorio:

| Configuración | Valor |
| --- | --- |
| Build Command | `npm --prefix backend install` |
| Start Command | `npm --prefix backend start` |

Las variables de entorno deben configurarse directamente en Render, incluyendo la conexión a MongoDB Atlas, la configuración JWT y las credenciales de Cloudinary.

### Configuración del frontend en Vercel

El frontend se compila para producción y se comunica con el backend mediante la siguiente variable de entorno:

`REACT_APP_API_URL=https://hermanos-jota-itba-2026.onrender.com/api`

### Guía de despliegue

Las instrucciones detalladas para configurar los servicios y las variables de entorno se encuentran en la [Guía de despliegue y variables de entorno](docs/despliegue-variables-entorno.md).

### Publicación de nuevas versiones

Para publicar una nueva versión de la aplicación:

1. Ejecutar las pruebas automatizadas del frontend y backend.
2. Verificar el funcionamiento de las funcionalidades modificadas.
3. Integrar los cambios en la rama configurada para producción.
4. Ejecutar o verificar el despliegue correspondiente en Render y Vercel.
5. Comprobar el endpoint Health Check del backend.
6. Verificar el funcionamiento del frontend y su comunicación con la API pública.

Los cambios en las variables de entorno deben configurarse en el proveedor correspondiente y aplicarse mediante un nuevo despliegue cuando sea necesario.

## Seguridad y configuración

- No subir archivos `.env` ni credenciales reales al repositorio.
- Mantener `backend/.env.example` únicamente con valores de ejemplo.
- Configurar secretos reales en las variables de entorno del proveedor de hosting.
- Verificar con Git que ningún `.env` sensible esté rastreado; estar incluido en `.gitignore` no elimina un archivo previamente versionado.
- No compartir la clave secreta JWT ni incluirla en el código del frontend.
- Utilizar claves JWT diferentes para desarrollo y producción.
- Utilizar HTTPS en producción para transmitir credenciales y tokens.
- Almacenar las contraseñas exclusivamente mediante bcrypt, nunca en texto plano.
- No permitir la asignación del rol `ADMIN` mediante el registro público.
- El backend actualmente usa `cors()` sin restricción de origen y no se debe considerar que el límite de catálogo sustituye a la autenticación o autorización.
- Las rutas de escritura del catálogo, la gestión de categorías y la subida de imágenes requieren un JWT válido y el rol `ADMIN`.
- El frontend almacena únicamente el JWT en `localStorage`, no las contraseñas ni los datos personales del usuario.
- El almacenamiento de JWT en `localStorage` implica exposición ante posibles vulnerabilidades XSS. Como mejora futura, se puede evaluar una estrategia basada en cookies HttpOnly, Secure y SameSite.
- El cierre de sesión elimina el token del cliente, pero no revoca el JWT en el servidor. Un token previamente obtenido puede continuar siendo válido hasta su expiración.
- La sesión se valida contra el backend al recuperar el token almacenado.
- El cliente HTTP centraliza el manejo de respuestas 401 en solicitudes autenticadas, permitiendo detectar sesiones que dejaron de ser válidas.
- Actualmente no se implementa renovación automática de tokens ni sincronización de sesión entre pestañas.
- Los usuarios autenticados únicamente pueden consultar sus propios pedidos, salvo los administradores.
- Los precios, subtotales y totales de los pedidos se calculan en el backend para evitar manipulaciones desde el cliente.
- El backend valida el stock disponible antes de confirmar la creación de un pedido.
- El estado de autenticación y el rol disponible en el frontend no sustituyen los controles de autorización que deben aplicarse en el backend.

## Integrantes

- Valentina Andrada Perino (Referente) — GitHub: `valenap-utn`
- Milagros Escarlon — GitHub: `milagros888`
- Agustín Alberto Leiva — GitHub: `agustin-arg`
- Dante Medici — GitHub: `dantemedici`
- Gerónimo Martín Córdoba — GitHub: `gerocd`
