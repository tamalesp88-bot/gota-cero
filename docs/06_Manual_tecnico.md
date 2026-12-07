# Documentación técnica — Gota Cero

## 1. Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | HTML5, CSS3, JavaScript (ES2020) sin librerías; gráficas SVG propias; generador de PDF propio (sin internet) |
| Backend / API | PHP 8 (PDO, `password_hash`), API REST en JSON |
| Base de datos | MySQL / MariaDB (InnoDB, utf8mb4) |
| Servidor | Apache de XAMPP (o cualquier hosting con PHP + MySQL) |

## 2. Estructura del proyecto

```
gotacero/
├── index.html              Marco de la app, login y degradados SVG
├── css/                    variables, base, layout, components, views, responsive
│                           gota.css (tema "abismo bioluminiscente": vidrio,
│                           brillos, relieve 3D, agua animada) y fx.css (cursor,
│                           pantalla de carga, login 3D, easter eggs, modo ligero)
├── js/
│   ├── fx.js               Efectos: lienzo de partículas, cursor, inclinación 3D,
│   │                       ondas, contadores animados y modo ligero automático
│   ├── eggs.js             Easter eggs, sonidos (WebAudio) y logros
│   ├── icons.js            Íconos e ilustraciones SVG
│   ├── store.js            Capa de datos (API o modo demo), migración de datos
│   │                       y cálculos (AC.calc: consumo, balance, medidores, alertas)
│   ├── ui.js               Formato, modales, formularios, tablas, CSV, imágenes
│   ├── charts.js           Gráficas de línea, barras y dona
│   ├── pdf.js              Generador de PDF (texto, tablas, formas, JPEG)
│   ├── informe.js          Informes PDF: reporte completo, ficha de fuga, bitácora
│   ├── auth.js             Sesión, roles y hash de contraseñas (modo demo)
│   ├── app.js              Arranque, menú, campana de alertas y enrutador (#/vista)
│   └── views/              dashboard, consumo, fugas, reportes, cisternas,
│                           medidores, mantenimiento, metas, usuarios,
│                           bitacora, config
├── api/
│   ├── index.php           API REST (rutas, permisos, CRUD, bitácora, respaldos)
│   ├── lib.php             Conexión, modelos tabla↔JSON, validación, utilidades
│   ├── config.php          Datos de conexión, zona horaria, roles y permisos
│   ├── install.php         Instalador (crea BD, tablas y usuarios iniciales;
│   │                       migra bases de la versión 2)
│   ├── uploads/            Fotografías de fugas (no ejecuta PHP)
│   └── backups/            Respaldos automáticos (no accesibles por web)
├── database/schema.sql     Script de la base de datos
├── tests/api_test.php      Pruebas automáticas de la API
└── docs/                   Documentación del proyecto
```

## 3. Instalación en XAMPP (paso a paso)

1. Instala **XAMPP** (incluye Apache, PHP y MySQL).
2. Copia la carpeta `gotacero` dentro de `C:\xampp\htdocs\`.
3. Abre el **XAMPP Control Panel** y presiona **Start** en **Apache** y **MySQL**.
4. En el navegador abre `http://localhost/gotacero/api/install.php`. Debe decir *Instalación completada*.
   (Alternativa: importar `database/schema.sql` en phpMyAdmin y luego abrir `install.php` para crear los usuarios.)
5. Abre `http://localhost/gotacero/` y entra con `matus@escuela.edu` / `gota123` (Administrador · Dirección).
6. **Cambia las contraseñas** de las cuentas de demostración o elimínalas, y crea las cuentas reales en *Usuarios*.
7. Captura los datos reales en *Configuración* (alumnos, trabajadores, tarifa por m³, días sin lectura, umbral de pérdidas, línea base, áreas y ubicaciones), en *Cisternas* y en *Medidores de agua* (lectura actual de la toma municipal M-00 y alta de los submedidores por área).

### Actualizar desde la versión 2 (pipas)
Abrir de nuevo `api/install.php`. El instalador detecta la base anterior y: quita la columna `id_cisterna` de `consumos` y agrega `id_medidor`; elimina la tabla `abastecimientos` (pipas); borra los parámetros `costoPipa` y `capacidadPipa`; reemplaza la cuenta de Dirección anterior por `matus@escuela.edu`, y crea el medidor de entrada M-00. Se puede ejecutar varias veces sin dañar los datos. **Haz un respaldo antes.** En modo demostración la migración se hace sola al abrir la app.

Para que otros equipos de la red escolar entren, usa la IP de la computadora servidor: `http://<IP>/gotacero/` (puede requerir permitir Apache en el Firewall de Windows).

### Configuración (`api/config.php`)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`: conexión a MySQL (en XAMPP: `root` sin contraseña). **En producción crea un usuario de MySQL con contraseña** y solo permisos sobre la base `gotacero`.
- `SESSION_HOURS`: duración de la sesión (8 h).
- `BACKUP_EVERY_HOURS` / `BACKUP_KEEP`: respaldo automático cada 24 h, se conservan 30.
- Zona horaria: `America/Mexico_City`.

## 4. Modos de funcionamiento

| Modo | Cuándo | Dónde se guardan los datos |
|---|---|---|
| **Servidor** | La app se abre desde `http://…` y responde `api/index.php?r=ping` | MySQL (multiusuario, permisos en servidor) |
| **Demostración** | Se abre `index.html` con doble clic (o no hay API) | `localStorage` del navegador (un solo equipo) |

El login indica en qué modo está. El modo demostración sirve para presentar el prototipo sin instalar nada.

## 5. Seguridad

- Contraseñas con **bcrypt** (`password_hash` / `password_verify`); se re-cifran automáticamente si PHP mejora el algoritmo.
- Token de sesión aleatorio de 256 bits; en la BD solo se guarda su **SHA-256**. Expira a las 8 h sin uso; se invalida al cerrar sesión o desactivar la cuenta.
- **Permisos por rol en el servidor** (`ROLES` en `config.php` + `perm_for()` en `lib.php`); la interfaz solo oculta lo que el rol no puede usar.
- Consultas preparadas (PDO) → sin inyección SQL. Salida HTML escapada (`AC.ui.esc`) → sin XSS. CSV protegido contra inyección de fórmulas.
- Fotografías: solo PNG/JPG verificados con `getimagesizefromstring`, máx. 5 MB, en una carpeta sin ejecución de PHP.
- `config.php`, `lib.php` y `backups/` bloqueados por `.htaccess`.
- Bitácora de auditoría con fecha, usuario, acción, registro y dirección IP, incluidos los inicios de sesión fallidos.

## 6. Respaldos y restauración

- **Automático:** con el primer uso de cada día se crea `api/backups/respaldo_AAAAMMDD_HHMMSS.json` (se conservan los 30 más recientes).
- **Manual:** *Configuración › Exportar respaldo* (Dirección).
- **Restaurar:** *Configuración › Importar respaldo* (reemplaza todos los datos; queda en la bitácora).
- Recomendación: copiar periódicamente la carpeta `api/backups` a una USB o a la nube institucional, y/o exportar la base desde phpMyAdmin.

## 7. Pruebas

```powershell
C:\xampp\php\php.exe tests\api_test.php http://localhost/gotacero
```
Crea registros de prueba y los elimina al final. Úsese con datos de demostración, no con la base real.

## 8. Mantenimiento del código

- Una vista = un archivo en `js/views/` con `perm`, `heading()` y `render(root)`; se registra en el menú `NAV` de `app.js` y con un `<script>` en `index.html`.
- Para agregar un campo: columna en `schema.sql` → modelo en `models()` de `lib.php` → formulario de la vista.
- Para agregar un permiso: tabla `ROLES` en `api/config.php` **y** en `js/auth.js`.
- Los cálculos de indicadores están en `AC.calc` (`js/store.js`); los del informe PDF en `AC.informe.metrics` (`js/informe.js`).
- **PDF:** `AC.pdf.create()` devuelve un documento con `addPage`, `text`, `wrap`, `rect`, `line`, `image`… y `output()`; usa Helvetica (WinAnsi, acentos en español) y tamaño carta. Para agregar una sección al informe, añádela a `SECTIONS` en `informe.js`.
- **Lecturas de medidor:** se validan en el navegador (`consumo.js`, `medidores.js`) y en el servidor (`check_meter` / `check_sequence` en `api/index.php`): la lectura nunca puede ser menor que la anterior del mismo medidor.
