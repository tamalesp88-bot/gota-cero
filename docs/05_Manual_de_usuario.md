# Manual básico de usuario — Gota Cero

Gota Cero sirve para **medir, controlar y reducir** el consumo de agua de la escuela. Funciona en computadora, tableta y celular.

## 1. Entrar al sistema

1. Abre el navegador y escribe la dirección que te dio la escuela (por ejemplo `http://192.168.1.10/gotacero`).
2. Escribe tu **correo** y **contraseña** y presiona **Entrar**.
3. Para salir usa **Cerrar sesión** (menú lateral o el botón de tu perfil arriba a la derecha).

> En el celular, el menú se abre con el botón ☰ de arriba a la izquierda.
> Cambia tu contraseña la primera vez en **Configuración › Mi perfil**.

## 2. ¿Qué puede hacer cada rol?

| Función | Dirección (Administrador) | Administración | Mantenimiento | Docente | Alumno |
|---|:-:|:-:|:-:|:-:|:-:|
| Ver el Dashboard y recomendaciones | ✔ | ✔ | ✔ | ✔ | ✔ |
| Reportar fugas y ver *mis reportes* | ✔ | ✔ | ✔ | ✔ | ✔ |
| Registrar consumo | ✔ | ✔ | ✔ | ✔ | |
| Atender / resolver fugas | ✔ | ✔ | ✔ | | |
| Cisternas: registrar lecturas | ✔ | ✔ | ✔ | | |
| Cisternas: crear / editar / eliminar | ✔ | ✔ | | | |
| Medidores de agua: registrar lecturas | ✔ | ✔ | ✔ | | |
| Medidores de agua: crear / editar / eliminar | ✔ | ✔ | | | |
| Tareas de mantenimiento | ✔ | | ✔ | | |
| Reportes y metas | ✔ | ✔ | | | |
| Datos de la escuela y catálogos | ✔ | ✔ | | | |
| Usuarios, bitácora y respaldos | ✔ | | | | |

## 3. Dashboard

Muestra el **consumo de hoy** (y si subió o bajó contra ayer), el **nivel de las cisternas**, las **alertas activas**, el **ahorro estimado**, la gráfica de los últimos 7 o 30 días y las últimas actividades.
- **Ver detalles** (alertas): lista de fugas pendientes, cisternas con nivel bajo y consumo anormal.
- **Ver recomendaciones**: consejos de ahorro, incluyendo el área que más consume esta semana.
- **Campana de alertas** (arriba a la derecha): el número indica cuántas alertas hay; al tocarla se ven y cada una lleva a la sección correspondiente (fugas, cisternas, medidores sin lectura o dañados, pérdidas altas).

## 4. Reportar una fuga (todos)

1. Menú **Reportar Fuga**.
2. Elige la **ubicación**, escribe la **descripción** y la **prioridad** (Baja = goteo, Media = fuga constante, Alta = chorro o inundación).
3. Opcional: toca **Subir imagen** para tomar o elegir una foto (PNG/JPG, máx. 5 MB).
4. Presiona **Enviar Reporte**. Aparece la confirmación con tu **número de reporte** (por ejemplo **F-0005**), la fecha y hora y el estado **Pendiente**.
5. Abajo, en *Mis reportes*, puedes ver cómo avanza: Pendiente → En atención → Resuelta.

## 5. Registrar consumo (Dirección, Administración, Mantenimiento, Docentes)

1. Menú **Registrar Consumo**.
2. Elige la **fecha**.
3. Si el área tiene medidor: elige el **medidor de agua**; el sistema selecciona su área y propone la última lectura como **lectura inicial**. Escribe la **lectura final** y el **consumo se calcula solo**. Una lectura menor que la anterior no se acepta.
4. Si el área no tiene medidor, elige el **área** y escribe directamente los litros.
5. **Guardar Registro**. Si el consumo del día es muy alto, aparece un aviso.
6. En *Historial de registros* puedes filtrar por fechas y área, editar tus registros y **Exportar CSV**.

## 6. Atender fugas (Mantenimiento, Administración, Dirección)

En **Reportar Fuga › Reportes de fugas**:
- **Atender**: la fuga pasa a *En atención* y se crea una tarea de mantenimiento.
- **Resolver**: escribe qué se reparó; se calcula el tiempo de atención.
- **Reabrir**: si la fuga volvió a aparecer.
- **Ver**: detalle con foto, fechas y litros desperdiciados estimados.
- **PDF**: descarga la ficha de la fuga (folio, datos, fotografía, tiempos y mantenimiento vinculado) para imprimirla o archivarla.

## 7. Cisternas

- **Registrar lectura**: escribe el nivel en % (0–100). Si queda por debajo del umbral (25 % por omisión) aparece la alerta de nivel bajo.
- **Historial**: gráfica y tabla de lecturas.
- Dirección/Administración pueden crear, editar y eliminar cisternas.

## 8. Medidores de agua (Dirección, Administración, Mantenimiento)

Hay dos tipos de medidor:
- **Entrada (toma municipal, M-00)**: mide el agua que llega a la escuela. Su lectura se registra como **suministro**, con el importe del recibo (si se deja vacío se estima con la *tarifa por m³* de Configuración).
- **Consumo (submedidores)**: uno por área (Edificio A, Baños, Cafetería…). Su lectura se registra como **consumo** del área.

En cada tarjeta se ve la carátula con la lectura actual, el consumo de hoy y del mes, los días desde la última lectura y una mini gráfica de 14 días.
- **Registrar lectura**: escribe la lectura actual del medidor; el sistema muestra los litros y el costo antes de guardar. No se acepta una lectura menor que la anterior.
- **Historial**: tabla de lecturas del medidor; se puede **Exportar CSV**.
- **Balance hídrico** (arriba): compara el agua que entró con el consumo registrado en el periodo. Si la diferencia (pérdidas) supera el umbral de Configuración (12 % por omisión), aparece una alerta de **posible fuga oculta**.
- Dirección/Administración pueden **crear, editar y eliminar** medidores y marcarlos como *Inactivo* o *Dañado*. Un medidor sin lectura en varios días o dañado genera alerta.

## 9. Mantenimiento

Crea tareas (reparaciones o revisiones) con fecha, responsable, estado, **costo** y, si aplica, la **fuga vinculada**. Al completar una tarea vinculada, el sistema ofrece marcar la fuga como resuelta.

## 10. Reportes (Dirección y Administración)

Elige el periodo (o los atajos 7 / 30 / 90 días / Este mes) y la pestaña:
- **Resumen**: consumo total, promedio diario, L/alumno/día, L/persona/día, gasto, fugas, ahorro y gráficas.
- **Mensual**: últimos 12 meses (consumo, agua recibida, gasto, pérdidas, fugas y cumplimiento de la meta).
- **Consumo**: detalle por día y por área, y **mapa de calor** (cada cuadro es un día; más oscuro = más consumo).
- **Fugas**: zonas con más fugas y lista completa con tiempo de atención.
- **Medidores y gasto**: agua recibida, gasto, balance hídrico y consumo por medidor.
- **Impacto**: periodo anterior vs. actual e indicadores ambientales.

Usa **Exportar CSV** (se abre en Excel), **Imprimir** o **Exportar PDF**. Al exportar a PDF se elige el periodo, el área y las secciones a incluir (portada, indicadores, gráficas, consumo por día y área, medidores y balance, fugas con fotografías, mantenimiento, metas, impacto, alertas y anexo de registros). El archivo se genera en el propio navegador, sin internet.

## 11. Metas

**Nueva meta**: elige el mes y el **% de reducción**; el sistema calcula el consumo objetivo con la línea base. Cada tarjeta muestra el avance, la proyección al cierre del mes y si la meta está *En ruta*, *En riesgo*, *Cumplida* o *Excedida*.

## 12. Usuarios, bitácora y respaldos (Dirección)

- **Usuarios**: crear cuentas, asignar rol, desactivar o eliminar. Siempre debe quedar al menos una cuenta de Dirección activa.
- **Bitácora**: quién hizo qué y cuándo (altas, cambios, bajas, inicios de sesión). Se puede buscar y exportar a CSV o **PDF**.
- **Configuración › Datos y respaldos**: descargar o restaurar un respaldo. El servidor además guarda una copia automática cada 24 horas.

## 13. Preguntas frecuentes

- **"Tu sesión expiró"**: pasaron más de 8 horas sin usar el sistema; vuelve a entrar.
- **"No se guardó el cambio"**: se perdió la conexión con el servidor; revisa la red e inténtalo de nuevo.
- **Olvidé mi contraseña**: pide a Dirección que te asigne una nueva en *Usuarios*.
