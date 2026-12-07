# Publicar Gota Cero en Render

Render ejecuta la app en un contenedor **Docker** (PHP 8.3 + Apache). Render no ofrece MySQL, así que la base de datos vive en un servicio externo; aquí se usa **Aiven** (MySQL gratis), pero sirve cualquier MySQL 8 / MariaDB.

Archivos que ya están listos en el proyecto:

| Archivo | Para qué |
|---|---|
| `Dockerfile` | Imagen PHP 8.3 + Apache + `pdo_mysql`, OPcache, compresión y caché |
| `deploy/apache.conf` | Activa los `.htaccess`, bloquea `database/`, `tests/`, `docs/`, cabeceras de seguridad y caché |
| `deploy/entrypoint.sh` | Usa el puerto de Render e instala/actualiza la base en cada arranque |
| `render.yaml` | Blueprint de Render con todas las variables |
| `.gitignore` / `.dockerignore` | No suben respaldos (tienen hashes de contraseñas) ni fotografías |

## 1. Base de datos (Aiven)

1. En <https://aiven.io> crea **Create service › MySQL › Free plan** (si ya tienes uno, por ejemplo el de Mercado Central, **puedes reutilizarlo**).
2. En **Overview › Connection information** copia la **Service URI**. Se ve así:
   `mysql://avnadmin:CONTRASEÑA@mysql-xxxx.aivencloud.com:12345/defaultdb?ssl-mode=REQUIRED`

Gota Cero crea su **propia base `gotacero`** dentro del servidor (variable `GOTA_DB_NAME`), así que no choca con otras apps que usen `defaultdb`.

## 2. Subir el proyecto a GitHub

```powershell
git init
git add .
git commit -m "Gota Cero"
git branch -M main
git remote add origin https://github.com/<tu-usuario>/gota-cero.git
git push -u origin main
```

Revisa que **no** se suban archivos de `api/backups/` ni fotos de `api/uploads/` (el `.gitignore` ya los excluye).

## 3. Crear el servicio en Render

1. En <https://render.com>, **New › Blueprint** y elige el repositorio. Render lee `render.yaml` y pide:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Pega la **Service URI** de Aiven |
| `GOTA_DB_NAME` | `gotacero` (ya viene puesto) |
| `GOTA_DB_SSL` | `1` (ya viene puesto) |
| `GOTA_INSTALL_KEY` | Render la genera sola |

   Opcional: `GOTA_DB_SSL_CA` con el texto completo del *CA certificate* de Aiven para verificar el certificado (y `GOTA_DB_SSL_STRICT=1` para exigirlo).
   Alternativa sin Blueprint: **New › Web Service**, *Language: Docker*, plan *Free*, y agrega las mismas variables en *Environment*.
2. Presiona **Deploy**. En *Logs* debe aparecer `Base de datos "gotacero" y tablas listas.`
3. Abre la dirección de Render (`https://gota-cero-xxxx.onrender.com`). Para comprobar la base, abre `…/api/index.php?r=ping`: debe decir `"app":"gotacero"` y `"db":true`.

> Las variables antiguas `AQUA_DB_*` siguen funcionando, pero `DATABASE_URL` tiene prioridad.

## 4. Primer uso (obligatorio)

1. Entra con `matus@escuela.edu` / `gota123`.
2. **Cambia de inmediato la contraseña** de todas las cuentas de demostración (*Configuración › Mi perfil* / *Usuarios*) o elimínalas: la app está en internet y esas contraseñas aparecen en la documentación.
3. Opcional: *Configuración › Restablecer datos de demostración* para cargar datos de ejemplo.

El instalador se ejecuta solo en cada arranque y no modifica datos existentes. Desde el navegador queda **bloqueado**; si se necesita, se abre con `https://…/api/install.php?key=<GOTA_INSTALL_KEY>`.

## 5. Limitaciones del plan gratuito

- **Se duerme** tras 15 minutos sin visitas; la siguiente visita tarda cerca de un minuto (la pantalla de carga con la gota cubre la espera).
- **Disco temporal:** las fotografías de fugas y los respaldos automáticos se borran al reiniciar o republicar (los datos de la base **no**, están en Aiven). Para conservarlos: plan de pago + disco (descomenta `disk` en `render.yaml` y agrega `GOTA_DATA_DIR=/var/data`), o descarga respaldos manuales (*Configuración › Exportar respaldo*).

## 6. Actualizar la app

Cada `git push` a `main` vuelve a publicar automáticamente. Si cambia la estructura de la base, el instalador la migra al arrancar.

## 7. Problemas comunes

| Síntoma | Causa probable |
|---|---|
| `No se pudo conectar a la base de datos` | `DATABASE_URL` vacía o mal copiada (incluye usuario, contraseña, host y puerto); el detalle está en *Logs* |
| `…?r=ping` muestra `"db":false` | Misma causa: la API funciona pero no llega a MySQL |
| `Access denied` en los logs | Usuario o contraseña de Aiven incorrectos |
| La pantalla entra en "modo demostración" | El navegador no llegó a la API; revisa que el servicio esté desplegado y despierto |
| Animaciones lentas en equipos viejos | Normal: la app activa sola el **modo ligero** cuando detecta pocos cuadros por segundo |
