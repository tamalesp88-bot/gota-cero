<?php
/* ==========================================================
   Gota Cero · Instalador
   1) Crea la base de datos y las tablas (database/schema.sql)
   2) Crea los usuarios iniciales con contraseña en hash
   3) Guarda la configuración inicial
   4) Migra bases de versiones anteriores (pipas → medidores de agua,
      cuenta de Dirección de demostración → Matus)

   Uso: abrir http://localhost/gotacero/api/install.php
        o en consola:  php api/install.php
   Si ya hay usuarios, no modifica nada (es seguro volver a abrirlo).
   ========================================================== */

require __DIR__ . '/config.php';

$cli = PHP_SAPI === 'cli';
$log = [];
$ok = true;

/* Protección: desde el navegador solo se permite en esta misma computadora (XAMPP)
   o, en un servidor publicado, con ?key=<GOTA_INSTALL_KEY>. En consola siempre se permite. */
if (!$cli) {
    $local = in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true) && empty($_SERVER['HTTP_X_FORWARDED_FOR']);
    $keyOk = INSTALL_KEY !== '' && hash_equals(INSTALL_KEY, (string)($_GET['key'] ?? ''));
    if (!$local && !$keyOk) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
        echo INSTALL_KEY === ''
            ? "Instalador bloqueado. En un servidor publicado se ejecuta solo al arrancar; para abrirlo desde el navegador define la variable GOTA_INSTALL_KEY y usa install.php?key=<clave>."
            : "Instalador bloqueado: falta la clave (install.php?key=<GOTA_INSTALL_KEY>) o es incorrecta.";
        exit;
    }
}

try {
    // Conexión sin base de datos para poder crearla
    $pdo = new PDO('mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';charset=utf8mb4', DB_USER, DB_PASS, db_options());
    $sql = file_get_contents(__DIR__ . '/../database/schema.sql');
    $sql = preg_replace('/^\s*--.*$/m', '', $sql);
    $sql = str_replace(['CREATE DATABASE IF NOT EXISTS gotacero', 'USE gotacero;'], ['CREATE DATABASE IF NOT EXISTS `' . DB_NAME . '`', 'USE `' . DB_NAME . '`;'], $sql);
    // Cada sentencia termina en ";" al final de la línea (los comentarios pueden contener ";")
    foreach (array_filter(array_map('trim', preg_split('/;\s*$/m', $sql))) as $stmt) $pdo->exec($stmt);
    $log[] = 'Base de datos "' . DB_NAME . '" y tablas listas.';

    /* ----- Migración desde la versión 2 (pipas / abastecimientos) ----- */
    $hasCol = fn(string $table, string $col) => (int)$pdo->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '$table' AND COLUMN_NAME = '$col'")->fetchColumn() > 0;
    $hasFk = fn(string $table, string $fk) => (int)$pdo->query("SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '$table' AND CONSTRAINT_NAME = '$fk'")->fetchColumn() > 0;
    if ($hasCol('consumos', 'id_cisterna')) {
        if ($hasFk('consumos', 'fk_consumos_cisterna')) $pdo->exec('ALTER TABLE consumos DROP FOREIGN KEY fk_consumos_cisterna');
        $pdo->exec('ALTER TABLE consumos DROP COLUMN id_cisterna');
        $log[] = 'Migración: se quitó la columna id_cisterna de consumos.';
    }
    if (!$hasCol('consumos', 'id_medidor')) {
        $pdo->exec('ALTER TABLE consumos ADD COLUMN id_medidor VARCHAR(40) NULL AFTER area, ADD KEY ix_consumos_medidor (id_medidor), ADD CONSTRAINT fk_consumos_medidor FOREIGN KEY (id_medidor) REFERENCES medidores (id_medidor) ON DELETE SET NULL');
        $pdo->exec('ALTER TABLE consumos MODIFY lectura_inicial BIGINT UNSIGNED NULL, MODIFY lectura_final BIGINT UNSIGNED NULL');
        $pdo->exec('UPDATE consumos SET lectura_inicial = NULL, lectura_final = NULL');
        $log[] = 'Migración: consumos ahora se vinculan a medidores de agua (las lecturas anteriores de cisterna se descartaron).';
    }
    if ((int)$pdo->query("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'abastecimientos'")->fetchColumn()) {
        $pdo->exec('DROP TABLE abastecimientos');
        $log[] = 'Migración: se eliminó la tabla de pipas (abastecimientos); el suministro ahora se registra con el medidor de entrada.';
    }
    $pdo->exec("DELETE FROM configuracion WHERE clave IN ('costoPipa', 'capacidadPipa')");
    /* ----- v4: tinacos y movimientos de agua ----- */
    if (!$hasCol('cisternas', 'tipo')) {
        $pdo->exec("ALTER TABLE cisternas ADD COLUMN tipo ENUM('Cisterna','Tinaco') NOT NULL DEFAULT 'Cisterna' AFTER ubicacion");
        $log[] = 'Migración: las cisternas ahora tienen tipo (Cisterna / Tinaco).';
    }
    $nivelType = (string)$pdo->query("SELECT DATA_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lecturas' AND COLUMN_NAME = 'nivel'")->fetchColumn();
    if (strtolower($nivelType) !== 'decimal') {
        $pdo->exec("ALTER TABLE lecturas MODIFY nivel DECIMAL(5,2) NOT NULL COMMENT 'Porcentaje 0-100 (con decimales)'");
        $log[] = 'Migración: el nivel de las lecturas ahora admite decimales.';
    }
    if (!$hasCol('lecturas', 'id_movimiento')) {
        $pdo->exec('ALTER TABLE lecturas ADD COLUMN id_movimiento VARCHAR(40) NULL AFTER id_usuario');
    }
    // Los tinacos se crean una sola vez (si después se eliminan, no se vuelven a crear)
    if ($pdo->exec("INSERT IGNORE INTO configuracion (clave, valor) VALUES ('_tinacos_v4', 'true')")) {
        if (!(int)$pdo->query("SELECT COUNT(*) FROM cisternas WHERE tipo = 'Tinaco'")->fetchColumn()) {
            $st = $pdo->prepare("INSERT IGNORE INTO cisternas (id_cisterna, nombre, ubicacion, tipo, capacidad, estado) VALUES (?,?,?,'Tinaco'," . TINACO_LITROS . ",'Activa')");
            foreach (TINACOS as $t) $st->execute($t);
            $log[] = 'Se crearon ' . count(TINACOS) . ' tinacos de 2,000 L.';
        }
    }
    // La cuenta de Dirección de demostración anterior se reemplaza por la de Matus (administrador)
    $old = $pdo->query("SELECT id_usuario FROM usuarios WHERE correo = 'shadday@escuela.edu'")->fetchColumn();
    if ($old) {
        $hasMatus = (int)$pdo->query("SELECT COUNT(*) FROM usuarios WHERE correo = 'matus@escuela.edu'")->fetchColumn();
        if ($hasMatus) $pdo->prepare('DELETE FROM usuarios WHERE id_usuario = ?')->execute([$old]);
        else $pdo->prepare("UPDATE usuarios SET nombre = 'Matus', correo = 'matus@escuela.edu', rol = 'direccion', estado = 1 WHERE id_usuario = ?")->execute([$old]);
        $pdo->prepare('DELETE FROM sesiones WHERE id_usuario = ?')->execute([$old]);
        $log[] = 'Se eliminó la cuenta shadday@escuela.edu y se creó la cuenta de administrador matus@escuela.edu.';
    }

    $n = (int)$pdo->query('SELECT COUNT(*) FROM usuarios')->fetchColumn();
    if ($n === 0) {
        $users = [
            ['u1', 'Matus', 'matus@escuela.edu', 'direccion'],
            ['u2', 'Marta Vázquez', 'marta@escuela.edu', 'administracion'],
            ['u3', 'Luis Ramírez', 'luis@escuela.edu', 'mantenimiento'],
            ['u4', 'Ana Torres', 'ana@escuela.edu', 'docente'],
            ['u5', 'Pedro Díaz', 'pedro@escuela.edu', 'alumno'],
        ];
        $st = $pdo->prepare('INSERT INTO usuarios (id_usuario, nombre, correo, contrasena, rol, estado) VALUES (?,?,?,?,?,1)');
        foreach ($users as $u) $st->execute([$u[0], $u[1], $u[2], password_hash('gota123', PASSWORD_DEFAULT), $u[3]]);
        $log[] = 'Usuarios de demostración creados (contraseña gota123, guardada como hash bcrypt). Cámbiala después de entrar.';

        $st = $pdo->prepare("INSERT INTO cisternas (id_cisterna, nombre, ubicacion, tipo, capacidad) VALUES (?,?,?,'Cisterna',?)");
        $st->execute(['ci1', 'Cisterna 1', 'Área Norte', 20000]);
        $st->execute(['ci2', 'Cisterna 2', 'Área Sur', 10000]);
        $log[] = 'Cisternas de ejemplo creadas (edítalas con los datos reales de la escuela).';
    } else {
        $log[] = "Ya existen $n usuario(s); no se modificaron.";
    }
    if (!(int)$pdo->query('SELECT COUNT(*) FROM medidores')->fetchColumn()) {
        $st = $pdo->prepare('INSERT INTO medidores (id_medidor, codigo, nombre, tipo, area, ubicacion, lectura_inicial, estado) VALUES (?,?,?,?,?,?,?,?)');
        $st->execute(['md0', 'M-00', 'Toma municipal', 'Entrada', null, 'Acceso principal', 0, 'Activo']);
        $log[] = 'Medidor de entrada M-00 (toma municipal) creado: captura su lectura actual y da de alta los submedidores en "Medidores de agua".';
    }

    $defaults = [
        'escuela' => 'CBTIS No. 166', 'alumnos' => 1200, 'trabajadores' => 120, 'tarifaM3' => 32, 'diasSinLectura' => 3, 'umbralPerdidas' => 12,
        'lineaBase' => 2100, 'metaDiaria' => 1500, 'umbralNivelBajo' => 25, 'umbralConsumo' => 1.4,
        'caudalFuga' => ['Baja' => 5, 'Media' => 30, 'Alta' => 120],
        'areas' => ['Dirección', 'Administración', 'Aulas – Edificio A', 'Aulas – Edificio B', 'Baños', 'Cafetería', 'Laboratorio', 'Jardines', 'Canchas', 'Mantenimiento'],
        'ubicaciones' => ['Área Norte', 'Área Sur', 'Edificio A', 'Edificio B', 'Baños de alumnos', 'Cafetería', 'Jardines', 'Canchas deportivas', 'Cuarto de bombas', 'Laboratorio', 'Dirección y oficinas'],
    ];
    $st = $pdo->prepare('INSERT IGNORE INTO configuracion (clave, valor) VALUES (?, ?)');
    foreach ($defaults as $k => $v) $st->execute([$k, json_encode($v, JSON_UNESCAPED_UNICODE)]);
    $log[] = 'Configuración inicial guardada.';

    foreach (['backups', 'uploads'] as $d) if (!is_dir(__DIR__ . "/$d")) mkdir(__DIR__ . "/$d", 0775, true);
    $log[] = 'Carpetas api/backups y api/uploads listas.';
} catch (Throwable $e) {
    $ok = false;
    $log[] = 'ERROR: ' . $e->getMessage();
    $log[] = 'Verifica que MySQL esté encendido en el panel de XAMPP y los datos de conexión en api/config.php (o la variable DATABASE_URL del servidor).';
}

if ($cli) { echo implode(PHP_EOL, $log) . PHP_EOL; exit($ok ? 0 : 1); }
?><!DOCTYPE html>
<html lang="es-MX"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Instalación · Gota Cero</title>
<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px;color:#123347}
li{margin:6px 0}.ok{color:#11804f}.bad{color:#c62839}a.btn{display:inline-block;margin-top:14px;padding:10px 18px;background:#1597ff;color:#fff;border-radius:10px;text-decoration:none}</style></head>
<body><h1>Gota Cero · Instalación</h1>
<p class="<?= $ok ? 'ok' : 'bad' ?>"><b><?= $ok ? 'Instalación completada.' : 'No se pudo completar la instalación.' ?></b></p>
<ul><?php foreach ($log as $l) echo '<li>' . htmlspecialchars($l) . '</li>'; ?></ul>
<?php if ($ok): ?><p>Entra con <code>matus@escuela.edu</code> / <code>gota123</code> (Administrador). Para cargar datos de ejemplo ve a
<b>Configuración → Restablecer datos de demostración</b>; para empezar con datos reales, captura las cisternas, los medidores y los consumos de la escuela.</p>
<a class="btn" href="../index.html">Abrir Gota Cero</a><?php endif; ?>
</body></html>
