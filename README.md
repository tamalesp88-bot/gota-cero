# Gota Cero — Monitoreo del agua escolar
**Aplicación Web para el Monitoreo del Consumo de Agua Escolar** · CBTIS No. 166 · Módulo IV, Submódulo 1

Sistema web para registrar niveles de cisternas, **lecturas de medidores de agua** (toma municipal y submedidores por área), consumo, fugas y mantenimiento; con balance hídrico, alertas, indicadores, gráficas, reportes, **informes en PDF**, metas de ahorro, bitácora y respaldos.

- **Frontend:** HTML + CSS + JavaScript (sin dependencias; el PDF se genera en el navegador, sin internet)
- **Backend / API:** PHP 8 (REST, JSON)
- **Base de datos:** MySQL / MariaDB

## Instalación rápida (XAMPP)
1. Copia esta carpeta a `C:\xampp\htdocs\gotacero`.
2. En el panel de XAMPP inicia **Apache** y **MySQL**.
3. Abre `http://localhost/gotacero/api/install.php` (crea la base, las tablas y los usuarios; si ya tenías una versión anterior, la **migra** automáticamente).
4. Abre `http://localhost/gotacero/`.
5. Opcional: *Configuración › Restablecer datos de demostración* para cargar 90 días de datos de ejemplo (con medidores y suministro).

**Publicar en internet (Render + MySQL en la nube):** ver [docs/08_Publicar_en_Render.md](docs/08_Publicar_en_Render.md) (incluye `Dockerfile` y `render.yaml`).

Sin servidor también funciona: doble clic en `index.html` abre el **modo demostración** (datos solo en ese navegador).

## Cuentas de demostración (contraseña `gota123`, guardada como hash)
| Rol | Correo |
|---|---|
| **Administrador (Dirección)** | **matus@escuela.edu** |
| Administración | marta@escuela.edu |
| Mantenimiento | luis@escuela.edu |
| Docente | ana@escuela.edu |
| Alumno | pedro@escuela.edu |

Cámbialas o elimínalas antes de usar el sistema con datos reales.

## Novedades de Gota Cero (v4)
- **Nueva identidad**: AquaControl ahora se llama **Gota Cero**, con logotipo nuevo y tema oscuro "abismo bioluminiscente" (vidrio, brillos cian, relieve y sombras en capas).
- **Efectos**: pantalla de carga con gota que cae, login con gota 3D y órbitas, fondo con plancton y burbujas, ondas al hacer clic, cursor personalizado en forma de gota, tarjetas que se inclinan en 3D con reflejo, números que cuentan solos y gráficas que se dibujan.
- **Modo ligero automático**: si el equipo va lento se apagan los efectos pesados sin perder funciones.
- **Easter eggs**: hay 9 secretos escondidos con sonidos y logros. El menú del avatar muestra cuántos llevas encontrados.
- **Distribución de agua** (nuevo apartado): 6 **tinacos de 2,000 L** además de las cisternas 1 y 2. En un solo lugar se hace el **traspaso** de cualquier depósito a otro (p. ej. cisterna → tinaco), el **reporte de llegada** (si llegó agua, a qué depósito y cuánta, o "no llegó") y el **gasto manual** (litros gastados o lectura final). Todo queda en el historial y los niveles se actualizan solos.
- **Ubicación de fugas guiada**: se elige con botones — baños de alumnos (hombres o mujeres; de servicios escolares o de la cancha), Compu aula 1 o 2, laboratorio de cómputo, laboratorio 1 o 2, biblioteca, salones 1 a 20, oficinas administrativas u otro lugar del catálogo.
- **Más 3D**: depósitos y botones con relieve y profundidad al inclinarse, sombras de piso y superficie de agua cilíndrica.
- **Pulido visual**: KPI con color propio, encabezados con aro luminoso, tablas con indicador al pasar el cursor, insignias con punto, estados vacíos animados y tira de tinacos en el dashboard.
- **Registro de cuentas**: en la pantalla de acceso, la pestaña *Crear cuenta* permite que cualquier persona se registre (entra como **Alumno**; Dirección le asigna otro rol en *Usuarios*). La API expone `POST ?r=register`.
- **Listo para Render** con `DATABASE_URL` (ver docs/08).

## Novedades de la versión 3
- **Medidores de agua** en lugar de pipas: medidor de entrada (toma municipal) y submedidores por área, con carátula tipo odómetro, historial y mini gráfica de 14 días.
- **Balance hídrico**: compara el agua que entra con el consumo registrado y alerta de posibles fugas ocultas.
- **Alertas nuevas**: medidor sin lectura reciente, medidor dañado, pérdidas altas; **campana de alertas** en el encabezado.
- **Validación de lecturas**: una lectura nunca puede ser menor que la anterior del mismo medidor (en el navegador y en el servidor).
- **Gasto con tarifa por m³** (recibo del ayuntamiento) y **mapa de calor** del consumo diario.
- **Exportar a PDF**: informe completo (portada, indicadores, gráficas, tablas, fugas con fotografías, mantenimiento, metas, impacto, alertas y anexo opcional), **ficha PDF de cada fuga** y **bitácora en PDF**.
- **Rediseño visual** con profundidad: sombras en capas, relieve, vidrio esmerilado, textura y agua animada.

## Documentación (productos finales de la rúbrica)
| Producto | Archivo |
|---|---|
| Documento de requerimientos; problema y objetivo; stakeholders y restricciones; RF y RNF; historias de usuario y criterios de aceptación; MoSCoW y Product Backlog | [docs/01_Documento_de_requerimientos.md](docs/01_Documento_de_requerimientos.md) |
| Prototipo de tres pantallas; diseño de arquitectura y base de datos | [docs/02_Prototipo_arquitectura_y_BD.md](docs/02_Prototipo_arquitectura_y_BD.md) |
| Casos de prueba y resultados (matriz de trazabilidad) | [docs/03_Casos_de_prueba_y_resultados.md](docs/03_Casos_de_prueba_y_resultados.md) |
| API | [docs/04_API.md](docs/04_API.md) |
| Manual básico de usuario | [docs/05_Manual_de_usuario.md](docs/05_Manual_de_usuario.md) |
| Documentación técnica e instalación | [docs/06_Manual_tecnico.md](docs/06_Manual_tecnico.md) |
| Reporte de indicadores e impacto (plantilla) | [docs/07_Reporte_de_indicadores_e_impacto.md](docs/07_Reporte_de_indicadores_e_impacto.md) |
| Frontend, backend, API y base de datos | `index.html`, `css/`, `js/`, `api/`, `database/schema.sql` |

## Pruebas automáticas
```
C:\xampp\php\php.exe tests\api_test.php http://localhost/gotacero
```
