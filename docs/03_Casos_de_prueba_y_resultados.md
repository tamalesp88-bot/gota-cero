# Casos de prueba y resultados — Gota Cero

**Fecha de ejecución:** 5 de diciembre de 2026 (versión 3: medidores de agua, cuenta de administrador Matus y exportación a PDF)
**Entorno:** Windows 11 · XAMPP (PHP 8.5, MariaDB) · navegador Chromium · servidor de pruebas `php -S localhost:8090`
**Datos:** datos de demostración cargados desde *Configuración › Restablecer datos de demostración*

Las pruebas de la API son **automáticas**: `php tests/api_test.php http://localhost/gotacero` (crean registros de prueba y los borran al terminar). Las de interfaz se hicieron **manualmente** en el navegador (escritorio y vista de celular de 375 px).

## 1. Matriz de trazabilidad

| Requerimiento | Historia | Prueba | Resultado |
|---|---|---|---|
| RF-01 Iniciar sesión | HU-01 | CP-02a, CP-02b, CP-02c, CP-19 | ✔ Pasa |
| RF-02 Roles | HU-01 | CP-08, CP-13, CP-15, CP-18 | ✔ Pasa |
| RF-03 Registrar cisternas | — | CP-M5 | ✔ Pasa |
| RF-04 Lecturas de nivel | HU-02 | CP-05a, CP-05b | ✔ Pasa |
| **RF-05 Registrar consumo** | **HU-03** | **CP-01** | ✔ Pasa |
| RF-06 Calcular consumo | HU-03 | CP-01a, CP-01b, CP-01c, CP-M1 | ✔ Pasa |
| RF-07 Medidores de agua | HU-13 | CP-20, CP-M9 | ✔ Pasa |
| RF-08 Suministro y gasto | HU-13 | CP-10, CP-M10 | ✔ Pasa |
| **RF-09 Reportar fuga** | **HU-06** | **CP-03**, CP-M2 | ✔ Pasa |
| RF-10 Fotografías | HU-06 | CP-03 | ✔ Pasa |
| **RF-11 Seguimiento de fuga** | **HU-08** | **CP-04** | ✔ Pasa |
| **RF-12 Alertas** | **HU-09** | **CP-05** | ✔ Pasa |
| RF-13 Consumo anormal | HU-10 | CP-M3 | ✔ Pasa |
| **RF-14 Gráficas** | **HU-11** | **CP-06** | ✔ Pasa |
| RF-15 Históricos | HU-12, HU-18 | CP-M4 | ✔ Pasa |
| RF-16 Reportes (CSV y PDF) | HU-15 | CP-M4, CP-M11 | ✔ Pasa |
| **RF-17 Consumo / alumno** | **HU-14** | **CP-07** | ✔ Pasa |
| RF-18 Metas | HU-20 | CP-11 | ✔ Pasa |
| RF-19 Mantenimiento | HU-17 | CP-12 | ✔ Pasa |
| RF-20 Bitácora | — | CP-16 | ✔ Pasa |
| RNF Protección | — | CP-14 | ✔ Pasa |
| RNF Integridad | — | CP-09, CP-01b, CP-01c, CP-05b, CP-11, CP-20 | ✔ Pasa |
| RNF Rendimiento | — | CP-17 | ✔ Pasa (32 ms) |
| RNF Usabilidad (celular) | HU-06 | CP-M2 | ✔ Pasa |

## 2. Casos de prueba detallados (los de la rúbrica)

### CP-01 — Registrar consumo
- **Precondición:** usuario de Mantenimiento autenticado; existe el medidor "M-03 · Baños".
- **Pasos:** 1) Entrar a *Registrar Consumo*; 2) elegir el medidor M-03 (el sistema selecciona el área "Baños" y propone la última lectura final como inicial); 3) escribir la lectura final 170 L mayor; 4) Guardar.
- **Resultado esperado:** el consumo calculado es 170 L, se guarda con fecha, usuario y hora, aparece en el historial y suma en "Hoy llevas".
- **Resultado obtenido:** ✔ igual al esperado. Si los litros no coinciden con las lecturas, el servidor responde *"El consumo no coincide con las lecturas del medidor."* (CP-01b). Si la lectura inicial es menor que la última del medidor, se rechaza (CP-01c), tanto en el navegador como en el servidor.

### CP-03 — Reporte de fuga (ejemplo de la rúbrica)
- **Precondición:** usuario autenticado (Alumno).
- **Pasos:** 1) ingresar al sistema; 2) seleccionar "Reportar fuga"; 3) seleccionar ubicación; 4) escribir descripción; 5) adjuntar fotografía; 6) seleccionar prioridad; 7) enviar.
- **Resultado esperado:** el sistema genera un número de reporte, registra fecha y hora, almacena la información y establece el estado como "Pendiente".
- **Resultado obtenido:** ✔ Se mostró la confirmación con **Número de reporte F-0005**, fecha y hora (4 Dic. 2026, 12:50 PM), ubicación, descripción, prioridad, usuario "Pedro Díaz" y estado **Pendiente**. La foto se guardó en `api/uploads/`. Aunque el cliente intente enviar otro estado, el servidor fuerza "Pendiente".

### CP-04 — Seguimiento de fuga
- **Precondición:** existe una fuga Pendiente.
- **Pasos:** 1) como Alumno intentar cambiar el estado (vía API); 2) como Mantenimiento presionar *Atender*; 3) presionar *Resolver* y escribir notas de cierre.
- **Resultado esperado:** el alumno recibe 403; la fuga pasa a "En atención" (se crea tarea de mantenimiento) y luego a "Resuelta" con tiempo de atención calculado.
- **Resultado obtenido:** ✔ igual al esperado.

### CP-05 — Alerta por nivel bajo
- **Pasos:** registrar en *Cisternas* una lectura de 15 % (umbral 25 %).
- **Resultado esperado:** aviso de nivel bajo, tarjeta en rojo y alerta en el dashboard. Un nivel de 140 % es rechazado.
- **Resultado obtenido:** ✔ igual al esperado.

### CP-06 — Gráficas de consumo
- **Pasos:** abrir el Dashboard (7 y 30 días) y *Reportes* (Resumen y Mensual).
- **Resultado esperado:** se dibujan la gráfica de línea diaria, la dona por área y las barras mensuales con los datos del periodo.
- **Resultado obtenido:** ✔ igual al esperado.

### CP-07 — Consumo por alumno
- **Pasos:** *Reportes › Resumen* con el periodo "30 días".
- **Resultado esperado:** L/alumno/día = consumo total ÷ días ÷ número de alumnos (1,200), y L/persona/día con 1,320 personas.
- **Resultado obtenido:** ✔ el valor coincide con el cálculo manual.

## 3. Resultados de las pruebas automáticas de la API

```
CP-00  PASA  La API responde y hay conexión a MySQL
CP-02a PASA  Login con contraseña incorrecta es rechazado
CP-02b PASA  Login correcto devuelve token para los 5 roles
CP-02c PASA  Sin sesión no se puede consultar información
CP-20  PASA  Administración da de alta medidores; no se repiten códigos y Mantenimiento no puede crearlos
CP-01a PASA  Mantenimiento registra consumo con lectura inicial/final
CP-01b PASA  Consumo que no coincide con las lecturas es rechazado
CP-01c PASA  Una lectura menor que la última lectura del medidor es rechazada
CP-09  PASA  Se rechazan litros negativos, fechas futuras y campos faltantes
CP-03  PASA  Alumno reporta fuga: número de reporte, fecha/hora, usuario, foto y estado "Pendiente"
CP-04a PASA  Un alumno NO puede cambiar el estado de una fuga
CP-04b PASA  Mantenimiento cambia la fuga a "En atención" y luego a "Resuelta"
CP-13  PASA  Un alumno solo ve sus propias fugas y no ve correos de otros usuarios
CP-08  PASA  Cada rol solo accede a sus funciones
CP-05a PASA  Mantenimiento registra lectura de nivel (15 %) que dispara la alerta en el dashboard
CP-05b PASA  Un nivel mayor a 100 % es rechazado
CP-10  PASA  Se registra el suministro del medidor de entrada con su costo; no se acepta en un submedidor
CP-11  PASA  Se establece una meta de reducción y no se permite duplicar el mes
CP-12  PASA  Se registra una acción de mantenimiento vinculada a la fuga, con costo
CP-14  PASA  Las contraseñas se guardan como hash bcrypt, nunca en texto plano
CP-15  PASA  Un usuario puede cambiar su nombre pero NO subirse de rol
CP-16  PASA  La bitácora conserva fecha, usuario y acción
CP-17  PASA  La carga completa de datos responde en menos de 2 segundos  (32 ms)
CP-18  PASA  Dirección no puede eliminar su propia cuenta
CP-19  PASA  Al cerrar sesión el token deja de funcionar

25 de 25 pruebas pasaron.
```

## 4. Pruebas manuales de interfaz

| ID | Prueba | Resultado |
|---|---|---|
| CP-M1 | Al elegir el medidor se selecciona su área y se propone la última lectura final; al escribir la final se calcula el consumo | ✔ |
| CP-M2 | Reporte de fuga en vista de celular (375 px): sin desplazamiento horizontal, confirmación legible | ✔ |
| CP-M3 | Consumo del día muy superior al promedio → aviso y alerta "por encima de lo normal" | ✔ |
| CP-M4 | Las 6 pestañas de *Reportes* (incluido el mapa de calor y "Medidores y gasto") se dibujan sin errores; CSV e impresión disponibles | ✔ |
| CP-M5 | Alta / edición de cisterna como Administración; Mantenimiento no ve el botón "Nueva cisterna" | ✔ |
| CP-M6 | Un Alumno solo ve *Dashboard*, *Reportar Fuga* y *Configuración*; al escribir `#/usuarios` en la URL se le niega el acceso | ✔ |
| CP-M7 | Recorrido por las 11 secciones como Dirección sin mensajes de error | ✔ |
| CP-M8 | Modo demostración sin servidor: inicia sesión, guarda en el navegador y las contraseñas quedan como hash; los datos de la versión 2 se migran solos | ✔ |
| CP-M9 | *Medidores de agua*: carátula, mini gráfica e historial; una lectura menor a la anterior se rechaza con mensaje; Mantenimiento registra lecturas pero no edita ni elimina medidores; el Alumno no ve la sección | ✔ |
| CP-M10 | Balance hídrico: entrada vs. consumo y % de pérdidas; si supera el umbral aparece la alerta y la campana muestra el número de alertas | ✔ |
| CP-M11 | Exportar PDF: el informe completo (9 páginas con todas las secciones, acentos correctos, "Página X de N"), la ficha de una fuga con fotografía (1 página) y la bitácora se descargan y abren en el visor de PDF | ✔ |
| CP-M12 | La cuenta shadday@escuela.edu ya no existe (inicio de sesión rechazado); matus@escuela.edu entra como Administrador (Dirección) | ✔ |

## 5. Pendientes de prueba (requieren la escuela)

- ⚠ Prueba con usuarios reales de cada rol (usabilidad) y anotar observaciones.
- ⚠ Prueba en los navegadores y celulares que usa la comunidad escolar.
- ⚠ Prueba de carga con varios usuarios simultáneos en la red de la escuela.
