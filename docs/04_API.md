# API REST — Gota Cero

**Base:** `http://<servidor>/gotacero/api/index.php?r=<recurso>[&id=<id>]`
**Formato:** JSON (UTF-8). Respuesta exitosa `{"ok": true, "data": …}`; error `{"ok": false, "error": "mensaje"}`.
**Sesión:** cabecera `X-Auth-Token: <token>` (se obtiene en `login`, dura 8 h y se renueva con el uso).

## Códigos de respuesta

| Código | Significado |
|---|---|
| 200 / 201 | Correcto / creado |
| 401 | Sin sesión, sesión expirada o credenciales incorrectas |
| 403 | El rol no tiene permiso para esa operación |
| 404 | Ruta o registro no encontrado |
| 409 | Duplicado (correo ya registrado, meta del mismo mes) |
| 422 | Datos inválidos o incompletos (el mensaje dice cuál) |
| 503 | No hay conexión con MySQL |

## Rutas

| Método | Ruta (`r=`) | Permiso | Descripción |
|---|---|---|---|
| GET | `ping` | público | Estado de la API y de la base de datos |
| POST | `login` | público | `{correo, password}` → `{token, user}` |
| POST | `register` | público | `{nombre, correo, password}` → crea una cuenta **Alumno** y devuelve `{token, user}` |
| POST | `logout` | sesión | Invalida el token |
| GET | `me` | sesión | Usuario actual |
| GET | `data` | sesión | Todos los datos visibles para el usuario (carga inicial) |
| PUT | `settings` | `config.school` | Guarda parámetros de la escuela y catálogos |
| GET | `bitacora` | Dirección | Últimos 2,000 registros de auditoría |
| GET | `backup` | Dirección | Respaldo completo en JSON |
| POST | `restore` | Dirección | Restaura un respaldo (o los datos de demostración) |
| POST | `clear` | Dirección | Borra los datos operativos |
| GET | `<colección>` / `&id=` | sesión | Lista o un registro |
| POST | `<colección>` | según tabla | Alta |
| PUT | `<colección>&id=` | según tabla | Cambio parcial (solo los campos enviados) |
| DELETE | `<colección>&id=` | según tabla | Baja |

### Colecciones, campos y permisos

| Colección | Tabla | Campos JSON | Alta | Cambio | Baja |
|---|---|---|---|---|---|
| `usuarios` | usuarios | nombre, correo, rol, activo, password (solo escritura) | Dirección | Dirección (cada usuario: su nombre y contraseña) | Dirección |
| `cisternas` | cisternas | nombre, ubicacion, tipo (Cisterna/Tinaco), capacidad, estado | Dir./Admin. | Dir./Admin. | Dir./Admin. |
| `lecturas` | lecturas | cisternaId, fecha (con segundos), nivel (0–100, con decimales), movimientoId (servidor) |
| `movimientos` | movimientos | tipo (Traspaso/Llegada/Gasto), origenId, destinoId, litros, notas | Dir./Admin./Mant. | — | Dir./Admin. | Dir./Admin./Mant. | Dir./Admin. | Dir./Admin. |
| `consumos` | consumos | fecha, area, medidorId, lecturaInicial, lecturaFinal, litros, obs | Todos menos Alumno | Propios (Dir./Admin.: todos) | Dir./Admin. |
| `medidores` | medidores | codigo, nombre, tipo (Consumo/Entrada), area, ubicacion, lecturaInicial, estado (Activo/Inactivo/Dañado), notas | Dir./Admin. | Dir./Admin. | Dir./Admin. |
| `suministros` | suministros | fecha, medidorId (medidor de Entrada), lecturaInicial, lecturaFinal, litros, costo, notas | Dir./Admin./Mant. | Dir./Admin. | Dir./Admin. |
| `fugas` | fugas | ubicacion, descripcion, prioridad, foto, estado, atendida, resuelta, notas | Todos | Dir./Admin./Mant. | Dir./Admin. |
| `mantenimientos` | mantenimientos | fecha, actividad, responsable, estado, fugaId, notas, costo | Dir./Admin./Mant. | Dir./Admin./Mant. | Dir./Admin. |
| `metas` | metas | periodo, porcentaje, litrosObjetivo, notas | Dir./Admin. | Dir./Admin. | Dir./Admin. |
| `actividades` | actividades | texto, tipo | Todos | — | — |

Campos que **asigna el servidor** (se ignoran si el cliente los envía): `usuarioId`/`reportadoPor`, `creado`, `folio`, y en fugas nuevas `fecha` y `estado = "Pendiente"`.

**Movimientos de agua** (`POST movimientos`): *Traspaso* pasa litros de `origenId` a `destinoId`; *Llegada* suma litros a `destinoId`; *Gasto* resta litros de `origenId`. El servidor toma el nivel actual de cada depósito (su última lectura), rechaza con 422 si el origen no tiene suficiente agua o si en el destino no cabe, y en una transacción guarda el movimiento y una lectura nueva por depósito con el nivel resultante. Responde `{data: movimiento, lecturas: [...]}`.

**Reglas de lecturas de medidor** (consumos y suministros nuevos): el medidor debe existir, estar activo y ser del tipo correcto (`Consumo` para consumos, `Entrada` para suministros); la lectura inicial es obligatoria y no puede ser menor que la última lectura final de ese medidor (ni que su lectura de instalación); `litros` debe ser igual a final − inicial. Si no se cumple, la API responde 422 con el motivo. El código de medidor es único y un medidor de consumo requiere área.

## Ejemplos

```http
POST /gotacero/api/index.php?r=login
Content-Type: application/json

{"correo":"luis@escuela.edu","password":"gota123"}
```
```json
{"ok":true,"token":"9f3c…","user":{"id":"u3","nombre":"Luis Ramírez","rol":"mantenimiento"}}
```

```http
POST /gotacero/api/index.php?r=consumos
X-Auth-Token: 9f3c…
Content-Type: application/json

{"fecha":"2026-12-04","area":"Baños","medidorId":"md3","lecturaInicial":48730,"lecturaFinal":48900,"litros":170}
```

```http
POST /gotacero/api/index.php?r=suministros
X-Auth-Token: 9f3c…
Content-Type: application/json

{"fecha":"2026-12-04","medidorId":"md0","lecturaInicial":1250000,"lecturaFinal":1256000,"litros":6000,"costo":192}
```

```http
POST /gotacero/api/index.php?r=fugas
X-Auth-Token: …

{"ubicacion":"Cafetería","descripcion":"Fuga en el bebedero","prioridad":"Alta","foto":"data:image/jpeg;base64,…"}
```
```json
{"ok":true,"data":{"id":"f…","folio":5,"fecha":"2026-12-04T12:50","estado":"Pendiente","reportadoPor":"u5","foto":"api/uploads/f…jpg", …}}
```

### Ejemplo para un sensor (etapa futura)
```bash
curl -X POST "http://servidor/gotacero/api/index.php?r=lecturas" \
     -H "X-Auth-Token: $TOKEN" -H "Content-Type: application/json" \
     -d '{"cisternaId":"ci1","fecha":"2026-12-04T09:00","nivel":63}'
```
