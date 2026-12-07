# Documento de requerimientos — Proyecto GOTA-CERO

**Sistema:** Gota Cero · Aplicación Web para el Monitoreo del Consumo de Agua Escolar
**Institución:** Centro de Bachillerato Tecnológico Industrial y de Servicios No. 166
**Módulo IV:** Desarrolla Aplicaciones Web en un Sistema de Información · Submódulo 1: Construye Aplicaciones WEB
**Semestre / grupo:** 5° A y B · **Docente:** Martha Cabrera Vázquez · **Periodo:** Sep 2026 – Ene 2027
**Integrantes del equipo:** ⚠ _(escribir nombres)_

> Las marcas **⚠ PENDIENTE** señalan información que solo el equipo puede obtener en la escuela (entrevistas, encuesta, observación, datos reales).

---

## 1. Descripción del problema

La escuela tiene aproximadamente **1,200 alumnos y 120 trabajadores** y un consumo de agua considerable. El agua llega por la toma municipal y, sin medición interna, se desconoce en qué áreas se consume y cuánto se pierde, lo que provoca:

- gasto elevado en el recibo de agua y dependencia del suministro externo;
- riesgo de desabasto;
- desconocimiento del consumo real (no hay registros sistemáticos);
- desperdicio por fugas que tardan en detectarse y atenderse, y por malas prácticas.

## 2. Objetivo

**Objetivo de negocio:** reducir progresivamente el consumo innecesario de agua y el gasto asociado, mediante un sistema que permita medir, monitorear, detectar anomalías y tomar decisiones basadas en datos.

**Objetivo inicial medible:** durante el primer mes de uso, establecer la **línea base del consumo promedio diario** y las principales fuentes de desperdicio. Con esos datos la institución fijará una meta realista de reducción (el sistema la registra en *Metas*).

**Alternativa de solución:** sistema web (Gota Cero) para registrar niveles de cisternas, **lecturas de medidores de agua** (toma municipal y submedidores por área), consumo, fugas y mantenimiento; calcular el balance hídrico; generar alertas, indicadores, gráficas, reportes e **informes PDF**; y recomendar acciones de ahorro.

### 2.1 Indicadores de éxito

| Indicador | Qué mide | Dónde se obtiene en Gota Cero |
|---|---|---|
| Consumo diario | Litros consumidos por día | Dashboard · Reportes › Resumen |
| Consumo semanal / mensual | Tendencia de consumo | Dashboard (7/30 días) · Reportes › Mensual |
| Litros por alumno / día | Consumo relativo a la población | Reportes › Resumen y Mensual |
| Nivel de cisterna | Disponibilidad de agua | Dashboard · Cisternas |
| Número de fugas | Problemas detectados | Reportes › Fugas |
| Tiempo de atención | Tiempo entre reporte y reparación | Reportes › Fugas (promedio) |
| Consumo antes / después | Impacto de las medidas de ahorro | Reportes › Impacto |
| Balance hídrico | Agua que entra vs. consumo registrado (fugas ocultas) | Medidores de agua · Reportes › Medidores |

## 3. Mapa de stakeholders

| Stakeholder | Participación | Interés / influencia | Rol en el sistema |
|---|---|---|---|
| Dirección | Consulta indicadores y toma decisiones | Alto / Alto | `direccion` = **Administrador** (acceso total; cuenta demo: Matus) |
| Administración | Control de gastos y administración general | Alto / Alto | `administracion` |
| Personal de mantenimiento | Registra niveles, lecturas y atiende fugas | Alto / Medio | `mantenimiento` |
| Docentes | Consultan información, reportan fugas y promueven el ahorro | Medio / Medio | `docente` |
| Alumnos | Reportan fugas y situaciones de desperdicio | Medio / Bajo | `alumno` |
| Comunidad escolar | Participa en acciones de ahorro, reporta fugas | Medio / Bajo | (vía docentes/alumnos) |

```mermaid
quadrantChart
    title Mapa de stakeholders (interés vs. influencia)
    x-axis Bajo interés --> Alto interés
    y-axis Baja influencia --> Alta influencia
    quadrant-1 Gestionar de cerca
    quadrant-2 Mantener satisfechos
    quadrant-3 Monitorear
    quadrant-4 Mantener informados
    Dirección: [0.85, 0.9]
    Administración: [0.8, 0.78]
    Mantenimiento: [0.85, 0.55]
    Docentes: [0.6, 0.45]
    Alumnos: [0.55, 0.25]
    Comunidad escolar: [0.4, 0.2]
```

## 4. Restricciones y datos por investigar

| Restricción / dato | Cómo se atiende | Estado |
|---|---|---|
| Población: 1,200 alumnos y 120 trabajadores | Configurable en *Configuración › Datos de la escuela* | ✔ |
| Presupuesto limitado | Software libre (XAMPP: Apache, PHP, MySQL), sin licencias | ✔ |
| Acceso desde computadora y teléfono | Diseño responsivo (probado a 375 px de ancho) | ✔ |
| Aprovechar la infraestructura existente | Corre en cualquier PC con XAMPP dentro de la red escolar | ✔ |
| Control de usuarios, permisos y respaldos | 5 roles, permisos validados en servidor, respaldo automático cada 24 h | ✔ |
| Número y capacidad de cisternas | Se capturan en *Cisternas* | ⚠ PENDIENTE: dato real |
| Edificios, sanitarios, bebederos y puntos de consumo | Catálogos de áreas y ubicaciones en *Configuración* | ⚠ PENDIENTE: recorrido |
| Historial de consumo diario/mensual y costo promedio | Se registra desde el primer día; tarifa por m³ configurable | ⚠ PENDIENTE: dato real (recibo) |
| Existencia y ubicación de medidores | Catálogo *Medidores de agua* (entrada y submedidores por área) | ⚠ PENDIENTE: recorrido e instalación de submedidores |
| Disponibilidad de Internet, red y servidor | Funciona en red local sin Internet (las fuentes caen a las del sistema) | ⚠ PENDIENTE: confirmar con la escuela |
| Posibilidad futura de sensores | La API REST ya permite que un dispositivo registre lecturas (ver §11 y `04_API.md`) | ✔ diseño |

## 5. Levantamiento de requerimientos

Se combinan **entrevistas, observación, prototipos rápidos e historias de usuario**.

### 5.1 Guion de entrevista — Dirección
1. ¿Cuánto se gasta aproximadamente en consumo de agua (recibo del ayuntamiento)? → ⚠ _respuesta_
2. ¿Quién realiza el registro del consumo de agua? → ⚠
3. ¿Cómo se registra actualmente el consumo de agua? → ⚠
4. ¿Qué información necesita dirección para tomar decisiones? → ⚠

### 5.2 Guion de entrevista — Mantenimiento
1. ¿Cómo saben actualmente cuánta agua hay? → ⚠
2. ¿Con qué frecuencia revisan las cisternas? → ⚠
3. ¿Cómo detectan una fuga? → ⚠
4. ¿Dónde ocurren con mayor frecuencia? → ⚠
5. ¿Cómo se reportan las fugas? → ⚠
6. ¿Cuánto tiempo tarda normalmente en atenderse una fuga? → ⚠
7. ¿Se lleva un registro de reparaciones? → ⚠

### 5.3 Encuesta breve para alumnos (propuesta)
1. ¿Has visto fugas de agua en la escuela en el último mes? (Sí / No / ¿Dónde?)
2. Si viste una fuga, ¿a quién se lo dijiste? (Nadie / Docente / Mantenimiento / Otro)
3. ¿Cuántas veces al día usas sanitarios y bebederos? (0–2 / 3–5 / más de 5)
4. ¿Usarías tu celular para reportar una fuga si fuera fácil? (Sí / No)
5. ¿Qué acción de ahorro te parece más útil? (abierta)

⚠ PENDIENTE: aplicar la encuesta (p. ej. Google Forms, muestra de 2–3 grupos) y anotar resultados.

### 5.4 Observación
⚠ PENDIENTE: recorrido por la escuela y mapa básico del sistema hidráulico (cisternas, tinacos, sanitarios, bebederos, jardines, llaves, medidores y puntos frecuentes de fuga). Con ese recorrido se actualizan los catálogos de **áreas** y **ubicaciones** del sistema.

---

## 6. Requerimientos funcionales

| ID | Requerimiento | Implementación en Gota Cero | Estado |
|---|---|---|---|
| RF-01 | Permitir iniciar sesión | Pantalla de login; validación en servidor con `password_verify` y token de sesión | ✔ |
| RF-02 | Administrar diferentes roles | 5 roles (Dirección, Administración, Mantenimiento, Docente, Alumno) en *Usuarios* | ✔ |
| RF-03 | Registrar cisternas | *Cisternas › Nueva cisterna* (nombre, ubicación, capacidad) | ✔ |
| RF-04 | Registrar lecturas de nivel | *Cisternas › Registrar lectura* (% y fecha/hora) + historial con gráfica | ✔ |
| RF-05 | Registrar consumo de agua | *Registrar Consumo* (fecha, medidor, área, lecturas, litros, observaciones) o *Medidores › Registrar lectura* | ✔ |
| RF-06 | Calcular el consumo del periodo | Consumo = lectura final − lectura inicial; la lectura inicial se sugiere con la última del medidor y no puede ser menor (cliente y servidor) | ✔ |
| RF-07 | Registrar abastecimiento mensual | *Medidores de agua*: lecturas del medidor de entrada (toma municipal) = agua recibida y días de suministro | ✔ |
| RF-08 | Registrar el costo de cada abastecimiento | Importe del recibo por lectura (o estimado con la tarifa por m³); gasto mensual y costo por alumno | ✔ |
| RF-09 | Permitir reportar fugas | *Reportar Fuga* (ubicación, descripción, prioridad, foto) | ✔ |
| RF-10 | Adjuntar fotografías | PNG/JPG hasta 5 MB, se comprime y se guarda en `api/uploads` | ✔ |
| RF-11 | Cambiar el estado de una fuga | Pendiente → En atención → Resuelta (y reabrir) | ✔ |
| RF-12 | Alertas por bajo nivel | Alerta cuando una cisterna baja del umbral configurable (25 %) | ✔ |
| RF-13 | Identificar consumos superiores a lo esperado | Alerta si el consumo del día supera 1.4 × el promedio de 14 días (configurable) | ✔ |
| RF-14 | Mostrar gráficas de consumo | Línea diaria, barras mensuales, dona por área, nivel de cisterna | ✔ |
| RF-15 | Consultar históricos | Historial filtrable de consumo, lecturas de nivel, historial por medidor, fugas y suministro | ✔ |
| RF-16 | Generar reportes | *Reportes*: 6 pestañas, exportar CSV, imprimir y **exportar informe PDF** (portada, gráficas, tablas, fotos); ficha PDF por fuga; bitácora PDF | ✔ |
| RF-17 | Indicadores de consumo por alumno | L/alumno/día y L/persona/día | ✔ |
| RF-18 | Establecer metas de reducción | *Metas*: % de reducción → consumo objetivo mensual, seguimiento y proyección | ✔ |
| RF-19 | Registrar acciones de mantenimiento | *Mantenimiento*: tareas con responsable, estado, costo y fuga vinculada | ✔ |
| RF-20 | Bitácora de modificaciones importantes | *Bitácora*: tabla de auditoría en servidor (fecha, usuario, acción, detalle, IP); exportable a CSV y PDF | ✔ |

### 6.1 Funciones adicionales (versión 3)

| ID | Función | Implementación |
|---|---|---|
| RF-A1 | Catálogo de medidores de agua | Alta, edición y baja (Administración/Dirección); código único; estados Activo, Inactivo, Dañado |
| RF-A2 | Balance hídrico | Entrada (toma municipal) − consumo registrado; alerta de posible fuga oculta si supera el umbral (12 %) |
| RF-A3 | Alertas de medidores | Medidor sin lectura en más de *N* días (3, configurable) y medidor dañado |
| RF-A4 | Campana de alertas | Contador y lista de alertas en el encabezado, con acceso directo a la sección |
| RF-A5 | Mapa de calor | Calendario de consumo diario en *Reportes › Consumo* |
| RF-A6 | Exportación PDF | Informe completo, ficha de fuga y bitácora generados en el navegador (sin librerías ni internet) |

## 7. Requerimientos no funcionales

| Categoría | Requerimiento | Cómo se cumple | Evidencia |
|---|---|---|---|
| Rendimiento | Consultas < 2 s | Carga completa de datos en ~30 ms en pruebas locales; índices en fechas | CP-17 |
| Usuarios | Soportar los usuarios de la escuela | MySQL + Apache; sesiones independientes por token | ⚠ prueba de carga real |
| Seguridad | Cada usuario accede solo a sus funciones | Permisos por rol en **servidor** (`api/config.php`) y en la interfaz | CP-08, CP-13, CP-15 |
| Autenticación | Credenciales seguras | Mínimo 6 caracteres; token aleatorio de 256 bits; sesión de 8 h; pausa ante contraseña incorrecta | CP-02 |
| Protección | No almacenar contraseñas en texto plano | bcrypt (`password_hash`) en servidor; SHA-256 con sal en modo demostración | CP-14 |
| Disponibilidad | Disponible en la jornada escolar | Servidor local XAMPP en la red escolar | ⚠ depende de la escuela |
| Usabilidad | Computadora, tableta y teléfono | Diseño responsivo | Prueba manual (375 px) |
| Accesibilidad | Botones y textos claros | Etiquetas en todos los campos, roles ARIA, foco visible, mensajes de error junto al campo | Revisión manual |
| Compatibilidad | Navegadores de la institución | HTML/CSS/JS estándar sin dependencias; probado en Chromium | ⚠ probar en navegadores de la escuela |
| Mantenibilidad | Código organizado y documentado | Módulos separados (vistas, datos, API), comentarios, este documento y el manual técnico | — |
| Escalabilidad | Incorporar sensores | API REST: un sensor puede enviar `POST lecturas` / `POST consumos` con un usuario técnico | Ver §11 |
| Respaldo | Respaldo periódico | Copia automática cada 24 h en `api/backups` (se conservan 30) + descarga manual | Manual técnico |
| Integridad | Evitar registros incompletos o inconsistentes | Validación en cliente, en servidor y restricciones de BD (FK, CHECK, UNIQUE) | CP-01b, CP-05b, CP-09, CP-11 |
| Auditoría | Fecha, usuario y acción | Tabla `bitacora` automática en cada alta, cambio, baja, login | CP-16 |

---

## 8. Historias de usuario y criterios de aceptación

| ID | Historia | Prioridad | Criterio de aceptación (Dado / Cuando / Entonces) | Estado |
|---|---|---|---|---|
| HU-01 | Como administrador, quiero registrar usuarios para controlar el acceso. | Debe | Dado que soy Dirección, cuando capturo nombre, correo único, rol y contraseña (≥ 6), entonces la cuenta se crea activa y queda en la bitácora. | ✔ |
| HU-02 | Como mantenimiento, quiero registrar el nivel de una cisterna. | Debe | Dado que estoy en *Cisternas*, cuando registro un nivel 0–100 % con fecha no futura, entonces se actualiza el nivel mostrado y su historial. | ✔ |
| HU-03 | Como mantenimiento, quiero registrar el consumo diario. | Debe | Dado que capturo lectura inicial y final, cuando guardo, entonces el sistema calcula litros = final − inicial y lo agrega al historial. | ✔ |
| HU-06 | Como alumno, quiero reportar una fuga desde mi celular. | Debe | Dado que el alumno está dentro del sistema, cuando selecciona la ubicación, describe la fuga y envía el reporte, el sistema genera un **número de reporte**, registra **fecha y hora, ubicación, descripción y usuario**, establece el estado **"Pendiente"** y **muestra una confirmación**. | ✔ (CP-03) |
| HU-07 | Como mantenimiento, quiero visualizar las fugas pendientes. | Debe | Cuando abro *Reportar Fuga*, veo pestañas Pendientes / En atención / Resueltas con prioridad y antigüedad. | ✔ |
| HU-08 | Como mantenimiento, quiero cambiar el estado de una fuga. | Debe | Cuando presiono *Atender* pasa a "En atención" y se crea una tarea de mantenimiento; al *Resolver* registro notas y se calcula el tiempo de atención. | ✔ (CP-04) |
| HU-09 | Como administrador, quiero alertas cuando el nivel sea bajo. | Debe | Cuando una lectura queda bajo el umbral, aparece una alerta en el dashboard y un aviso al guardarla. | ✔ (CP-05) |
| HU-10 | Como administrador, quiero una alerta si el consumo es anormalmente alto. | Debe | Cuando el consumo del día supera el umbral sobre el promedio de 14 días, aparece una alerta. | ✔ |
| HU-11 | Como dirección, quiero gráficas de consumo. | Debería | Veo gráfica diaria (7/30 días), mensual y por área. | ✔ (CP-06) |
| HU-12 | Como dirección, quiero comparar periodos. | Debería | En *Reportes › Impacto* elijo un periodo y se compara con el periodo anterior de igual duración; *Mensual* compara 12 meses. | ✔ |
| HU-13 | Como administración, quiero conocer el gasto mensual en agua. | Debería | *Medidores de agua* muestra el agua recibida y el gasto del mes; *Reportes › Mensual* muestra el gasto por mes. | ✔ |
| HU-14 | Como dirección, quiero consultar el consumo por alumno. | Debería | Reportes muestra L/alumno/día del periodo y por mes. | ✔ (CP-07) |
| HU-15 | Como administrador, quiero reportes mensuales. | Debería | *Reportes › Mensual* con exportación CSV; *Exportar PDF* genera el informe completo del periodo elegido. | ✔ |
| HU-16 | Como usuario, quiero recomendaciones de ahorro. | Podría | En el dashboard, *Ver recomendaciones* muestra consejos generales y basados en los datos (área de mayor consumo, fugas activas). | ✔ |
| HU-17 | Como administrador, quiero registrar acciones de mantenimiento. | Podría | Registro tareas con responsable, estado, costo y fuga vinculada. | ✔ |
| HU-18 | Como administrador, quiero el historial de fugas por zona. | Podría | *Reportes › Fugas* muestra "Zonas con más fugas". | ✔ |
| HU-19 | Como responsable ambiental, quiero indicadores de ahorro. | Podría | *Reportes › Impacto* muestra agua ahorrada (L y m³), dinero ahorrado según la tarifa y agua perdida por fugas. | ✔ |
| HU-20 | Como administrador, quiero configurar metas de reducción. | Podría | En *Metas* capturo el % de reducción y el sistema calcula el consumo objetivo y su avance. | ✔ |

> HU-04 y HU-05 no aparecen en el backlog original del docente; se respetó la numeración.

## 9. Priorización MoSCoW

| Prioridad | Elementos | Estado |
|---|---|---|
| **MUST HAVE** | Inicio de sesión, roles, cisternas, consumo, niveles, medidores, costos, fugas, seguimiento, alertas y dashboard | ✔ completos |
| **SHOULD HAVE** | Gráficas, comparación de periodos, indicadores por alumno, reportes e historial | ✔ completos |
| **COULD HAVE** | Recomendaciones, metas, indicadores ambientales, acciones de mantenimiento, balance hídrico, informes PDF, mapa de calor | ✔ completos |
| **WON'T HAVE (por ahora)** | Integración automática con sensores, app móvil nativa, inteligencia artificial | Fuera de alcance (la API queda preparada para sensores) |

## 10. Product Backlog y Sprints

| Sprint | Objetivo | Historias / tareas | Estado |
|---|---|---|---|
| Sprint 0 | Entender el problema | Entrevistas, encuesta, observación, stakeholders, HU, MoSCoW, prototipo de 3 pantallas, backlog, requerimientos críticos del MVP | Documentos ✔ · trabajo de campo ⚠ |
| Sprint 1 | MVP de captura | HU-01, HU-02, HU-03, HU-06 | ✔ |
| Sprint 2 | Seguimiento y alertas | HU-07, HU-08, HU-09, HU-10, medidores y suministro (RF-07/08) | ✔ |
| Sprint 3 | Análisis | HU-11 a HU-15 | ✔ |
| Sprint 4 | Mejora continua | HU-16 a HU-20, bitácora, respaldos, pruebas, documentación | ✔ |
| Sprint 5 | Implantación | Instalar en la escuela, capturar datos reales 1 mes, línea base, reporte de impacto | ⚠ PENDIENTE |

**Requerimientos críticos del MVP:** RF-01, RF-02, RF-03, RF-04, RF-05, RF-06, RF-09, RF-11, RF-12 y el dashboard.

### Checklist del Sprint 0

- [ ] Entrevistar a dirección, mantenimiento y administración (guiones en §5)
- [ ] Aplicar una encuesta breve a alumnos (§5.3)
- [ ] Observar instalaciones y puntos de consumo (§5.4)
- [ ] Identificar procesos actuales y problemas
- [x] Elaborar mapa de stakeholders (§3)
- [x] Crear historias de usuario (§8)
- [x] Priorizar con MoSCoW (§9)
- [x] Crear el prototipo de tres pantallas (`02_Prototipo_arquitectura_y_BD.md`)
- [ ] Validar el prototipo con usuarios reales (anotar comentarios)
- [x] Elaborar Product Backlog (§10)
- [x] Definir los requerimientos críticos del MVP (§10)

## 11. Evolución hacia sensores

Primera versión: captura manual. Segunda etapa: sensores de nivel y flujo.

`Sensores → API → Servidor/Backend → Base de datos → Dashboard`, y los usuarios acceden por el Frontend desde computadora o celular. La API ya recibe `POST ?r=lecturas`, `POST ?r=consumos` y `POST ?r=suministros` (con el medidor y sus lecturas) en JSON, de modo que un microcontrolador (p. ej. ESP32) con una cuenta técnica de rol *mantenimiento* podría enviar lecturas automáticamente sin cambiar la base de datos.
