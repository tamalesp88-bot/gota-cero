# Prototipo, arquitectura y base de datos — Gota Cero

## 1. Prototipo de tres pantallas

| Pantalla | Información principal (rúbrica) | En Gota Cero |
|---|---|---|
| Dashboard o cuadro de mando | Nivel de cisterna, consumo del día/mes, alertas, fugas y gráficas | Consumo de hoy (con % vs. ayer), nivel promedio de cisternas, alertas activas (fugas, nivel bajo, consumo anormal), ahorro estimado, gráfica 7/30 días, últimas actividades y recomendaciones |
| Registrar consumo | Fecha, cisterna, lectura inicial/final, consumo calculado y observaciones | Fecha, medidor de agua (selecciona el área), lectura inicial (sugerida con la última final), lectura final, consumo calculado automáticamente, observaciones e historial filtrable |
| Reportar fuga | Ubicación, tipo, descripción, fotografía y prioridad | Ubicación, descripción, prioridad (Baja · goteo / Media · constante / Alta · chorro — equivale al *tipo*), fotografía, confirmación con número de reporte |

**Inicio de sesión**

![Inicio de sesión](img/00_login.jpg)

**1. Dashboard**

![Dashboard](img/01_dashboard.jpg)

**2. Registrar consumo**

![Registrar consumo](img/02_registrar_consumo.jpg)

**3. Reportar fuga** (y confirmación en celular)

![Reportar fuga](img/03_reportar_fuga.jpg) ![Confirmación en celular](img/04_confirmacion_fuga_celular.jpg)

> ⚠ PENDIENTE: validar el prototipo con al menos un usuario de cada stakeholder y anotar aquí sus comentarios y los cambios realizados.

## 2. Arquitectura

```mermaid
flowchart LR
    subgraph Cliente["Frontend (navegador: PC, tableta o celular)"]
      UI["index.html + css/ + js/views/*<br/>(vistas por módulo)"]
      ST["js/store.js<br/>capa de datos"]
      UI --> ST
    end
    subgraph Servidor["Servidor escolar (XAMPP)"]
      API["api/index.php<br/>API REST en PHP<br/>validación · permisos · bitácora"]
      DB[("MySQL / MariaDB<br/>base gotacero")]
      FS["api/uploads (fotos)<br/>api/backups (respaldos)"]
      API --> DB
      API --> FS
    end
    ST -- "JSON por HTTP<br/>cabecera X-Auth-Token" --> API
    SENS["Sensores de nivel/flujo<br/>(etapa futura)"] -. "POST lecturas / consumos" .-> API
```

- **Frontend:** HTML5, CSS3 y JavaScript sin librerías externas (gráficas en SVG propias). Una vista por módulo en `js/views/`.
- **Capa de datos (`js/store.js`):** si la página se abre desde un servidor con la API, todas las operaciones se envían a la API; si se abre con doble clic (sin servidor), funciona en **modo demostración** con `localStorage`.
- **Backend / API (`api/`):** PHP 8 con PDO (consultas preparadas, sin inyección SQL). Valida datos, aplica permisos por rol, guarda fotos, registra la bitácora y genera respaldos.
- **Base de datos:** MySQL/MariaDB (`database/schema.sql`), InnoDB con llaves foráneas, `CHECK` y `UNIQUE`.

### Flujo de una operación (ej. reportar fuga)
1. El alumno llena el formulario → `store.addAsync('fugas', …)`.
2. `POST api/index.php?r=fugas` con el token de sesión.
3. La API valida sesión y permiso `fugas`, valida campos, guarda la foto, asigna **folio**, **fecha/hora del servidor**, **usuario** y estado **Pendiente**.
4. Inserta en `fugas`, registra en `bitacora` y responde el registro.
5. La interfaz muestra la confirmación con el número de reporte.

## 3. Modelo entidad–relación

```mermaid
erDiagram
    USUARIOS ||--o{ SESIONES : "inicia"
    USUARIOS ||--o{ LECTURAS : "registra"
    USUARIOS ||--o{ CONSUMOS : "registra"
    USUARIOS ||--o{ SUMINISTROS : "registra"
    USUARIOS ||--o{ FUGAS : "reporta"
    USUARIOS ||--o{ ACTIVIDADES : "genera"
    CISTERNAS ||--o{ LECTURAS : "tiene"
    MEDIDORES ||--o{ CONSUMOS : "lectura de"
    MEDIDORES ||--o{ SUMINISTROS : "lectura de"
    FUGAS ||--o{ MANTENIMIENTOS : "se atiende con"

    USUARIOS { varchar id_usuario PK
      varchar nombre
      varchar correo UK
      varchar contrasena "hash bcrypt"
      enum rol
      tinyint estado }
    CISTERNAS { varchar id_cisterna PK
      varchar nombre
      varchar ubicacion
      int capacidad
      varchar estado }
    LECTURAS { varchar id_lectura PK
      varchar id_cisterna FK
      datetime fecha
      tinyint nivel
      varchar id_usuario FK }
    CONSUMOS { varchar id_consumo PK
      date fecha
      char periodo
      varchar area
      varchar id_medidor FK
      bigint lectura_inicial
      bigint lectura_final
      int litros
      text observaciones
      varchar id_usuario FK }
    MEDIDORES { varchar id_medidor PK
      varchar codigo UK
      varchar nombre
      enum tipo "Consumo | Entrada"
      varchar area
      varchar ubicacion
      bigint lectura_inicial
      enum estado "Activo | Inactivo | Dañado" }
    SUMINISTROS { varchar id_suministro PK
      date fecha
      varchar id_medidor FK
      bigint lectura_inicial
      bigint lectura_final
      int litros
      decimal costo
      varchar id_usuario FK }
    FUGAS { varchar id_fuga PK
      int folio UK
      varchar ubicacion
      varchar descripcion
      varchar fotografia
      datetime fecha_reporte
      enum prioridad
      enum estado
      varchar id_usuario FK
      datetime fecha_atencion
      datetime fecha_resolucion }
    MANTENIMIENTOS { varchar id_mantenimiento PK
      varchar id_fuga FK
      date fecha
      varchar actividad
      varchar responsable
      enum estado
      text observaciones
      decimal costo }
    METAS { varchar id_meta PK
      char periodo UK
      decimal porcentaje_reduccion
      int consumo_objetivo }
    ACTIVIDADES { varchar id_actividad PK
      datetime fecha
      varchar texto
      varchar id_usuario FK }
    BITACORA { int id_bitacora PK
      datetime fecha
      varchar id_usuario
      varchar accion
      varchar entidad
      text detalle }
    CONFIGURACION { varchar clave PK
      text valor }
```

## 4. Correspondencia con la base de datos propuesta en la rúbrica

| Entidad (rúbrica) | Campos de la rúbrica | Tabla y campos en Gota Cero |
|---|---|---|
| Usuario | id_usuario, nombre, correo, contraseña, rol, estado | `usuarios`: id_usuario, nombre, correo, contrasena (hash), rol, estado |
| Cisterna | id_cisterna, nombre, ubicación, capacidad, estado | `cisternas`: id_cisterna, nombre, ubicacion, capacidad, estado |
| Lectura | id_lectura, id_cisterna, fecha, nivel, usuario | `lecturas`: id_lectura, id_cisterna, fecha, nivel, id_usuario |
| Consumo | id_consumo, fecha, litros, periodo, observaciones | `consumos`: id_consumo, fecha, litros, periodo, observaciones **+** área, medidor, lectura_inicial, lectura_final (RF-06) |
| Fuga | id_fuga, ubicación, descripción, fotografía, fecha_reporte, prioridad, estado, fecha_atención | `fugas`: todos **+** folio (número de reporte), id_usuario (quién reportó), fecha_resolucion, notas |
| Mantenimiento | id_mantenimiento, id_fuga, fecha, actividad, responsable, observaciones, costo | `mantenimientos`: todos **+** estado |
| Meta | id_meta, periodo, porcentaje_reduccion, consumo_objetivo | `metas`: todos **+** notas |
| _(adicionales)_ | — | `medidores` (toma municipal y submedidores por área, RF-07), `suministros` (agua recibida por el medidor de entrada, RF-08), `bitacora` (RF-20), `sesiones`, `actividades`, `configuracion` |

## 5. Diccionario de datos (resumen)

| Tabla | Campo | Tipo | Reglas |
|---|---|---|---|
| usuarios | correo | VARCHAR(120) | Único, formato de correo |
| usuarios | contrasena | VARCHAR(255) | Hash bcrypt, nunca texto plano |
| usuarios | rol | ENUM | direccion, administracion, mantenimiento, docente, alumno |
| lecturas | nivel | TINYINT | 0 a 100 (CHECK) |
| consumos | litros | INT | > 0 (CHECK); igual a final − inicial si hay lecturas |
| consumos | periodo | CHAR(7) | AAAA-MM, se calcula de la fecha |
| consumos / suministros | lectura_inicial, lectura_final | BIGINT | La inicial no puede ser menor que la última lectura del mismo medidor |
| medidores | codigo | VARCHAR(20) | Único (ej. M-00) |
| medidores | tipo | ENUM | Consumo (submedidor de un área), Entrada (toma municipal) |
| medidores | estado | ENUM | Activo, Inactivo, Dañado |
| fugas | folio | INT AUTO_INCREMENT | Único; se muestra como F-0001 |
| fugas | estado | ENUM | Pendiente, En atención, Resuelta |
| fugas | prioridad | ENUM | Baja, Media, Alta |
| metas | periodo | CHAR(7) | Único (una meta por mes) |
| bitacora | accion | VARCHAR(20) | crear, modificar, eliminar, login, login fallido, logout, respaldo, restaurar |

El script completo está en [`database/schema.sql`](../database/schema.sql).
