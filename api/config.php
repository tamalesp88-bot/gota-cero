<?php
/* ==========================================================
   Gota Cero · Configuración del servidor
   Ajusta los datos de conexión a MySQL según tu instalación.
   (En XAMPP, por omisión: usuario "root" sin contraseña.)

   En un servidor (Render, Docker…) se configura con variables:
     DATABASE_URL     mysql://usuario:contraseña@host:puerto/base?ssl-mode=REQUIRED
                      (la URL que dan Aiven, TiDB Cloud, Railway, etc.)
     GOTA_DB_NAME     base de datos a usar (tiene prioridad sobre la de la URL)
     GOTA_DB_HOST / GOTA_DB_PORT / GOTA_DB_USER / GOTA_DB_PASS   (alternativa por partes)
     GOTA_DB_SSL=1    conexión cifrada
     GOTA_DB_SSL_CA   ruta o texto PEM del certificado CA (opcional)
     GOTA_DB_SSL_STRICT=1  valida el certificado aunque no haya CA propio
     GOTA_INSTALL_KEY clave para abrir api/install.php desde el navegador
   Las variables antiguas AQUA_DB_* siguen funcionando.
   ========================================================== */

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'config.php') { http_response_code(403); exit; }

/** Lee GOTA_<nombre> y, si no existe, el nombre antiguo AQUA_<nombre>. */
function gc_env(string $name): ?string {
    foreach (["GOTA_$name", "AQUA_$name"] as $k) {
        $v = getenv($k);
        if ($v !== false && $v !== '') return $v;
    }
    return null;
}
function gc_flag(?string $v): bool { return in_array(strtolower((string)$v), ['1', 'true', 'si', 'sí', 'yes', 'on', 'required', 'require', 'verify_ca', 'verify_identity'], true); }

/* DATABASE_URL (si existe) da los valores base; las variables por partes la ajustan. */
$gcUrl = ['host' => null, 'port' => null, 'user' => null, 'pass' => null, 'name' => null, 'ssl' => false];
$rawUrl = (string)getenv('DATABASE_URL');
if ($rawUrl !== '' && preg_match('~^mysql://~i', $rawUrl)) {
    $p = parse_url($rawUrl);
    if ($p) {
        parse_str($p['query'] ?? '', $qs);
        $sslMode = $qs['ssl-mode'] ?? $qs['sslmode'] ?? $qs['ssl'] ?? '';
        $gcUrl = [
            'host' => $p['host'] ?? null,
            'port' => isset($p['port']) ? (string)$p['port'] : null,
            'user' => isset($p['user']) ? rawurldecode($p['user']) : null,
            'pass' => isset($p['pass']) ? rawurldecode($p['pass']) : null,
            'name' => isset($p['path']) ? (trim(rawurldecode($p['path']), '/') ?: null) : null,
            'ssl'  => gc_flag($sslMode) || stripos((string)($p['host'] ?? ''), 'aivencloud.com') !== false,
        ];
    }
}

define('DB_HOST', gc_env('DB_HOST') ?? $gcUrl['host'] ?? '127.0.0.1');
define('DB_PORT', gc_env('DB_PORT') ?? $gcUrl['port'] ?? '3306');
define('DB_NAME', gc_env('DB_NAME') ?? $gcUrl['name'] ?? 'gotacero');
define('DB_USER', gc_env('DB_USER') ?? $gcUrl['user'] ?? 'root');
define('DB_PASS', gc_env('DB_PASS') ?? $gcUrl['pass'] ?? '');
define('DB_CONFIGURED', gc_env('DB_HOST') !== null || $gcUrl['host'] !== null);
// Conexión cifrada (bases en la nube: Aiven, TiDB Cloud, etc.)
define('DB_SSL', gc_env('DB_SSL') !== null ? gc_flag(gc_env('DB_SSL')) : $gcUrl['ssl']);
define('DB_SSL_STRICT', gc_flag(gc_env('DB_SSL_STRICT')));
// Clave para abrir api/install.php desde el navegador fuera de esta computadora.
define('INSTALL_KEY', (string)gc_env('INSTALL_KEY'));
unset($gcUrl, $rawUrl, $p, $qs, $sslMode);

define('APP_ID', 'gotacero');
define('APP_NAME', 'Gota Cero');
define('API_VERSION', '4.0');
define('SESSION_HOURS', 8);            // duración de la sesión (se renueva con el uso)
define('BACKUP_EVERY_HOURS', 24);      // respaldo automático periódico
define('BACKUP_KEEP', 30);             // cuántos respaldos conservar
define('MAX_PHOTO_MB', 5);
define('TINACO_LITROS', 2000);         // capacidad de cada tinaco
/** Tinacos que se crean al instalar: [id, nombre, ubicación] (todos de TINACO_LITROS) */
const TINACOS = [
    ['tq1', 'Tinaco 1', 'Edificio A'],
    ['tq2', 'Tinaco 2', 'Edificio B'],
    ['tq3', 'Tinaco 3', 'Baños de alumnos'],
    ['tq4', 'Tinaco 4', 'Cafetería'],
    ['tq5', 'Tinaco 5', 'Laboratorio'],
    ['tq6', 'Tinaco 6', 'Dirección y oficinas'],
];

date_default_timezone_set('America/Mexico_City');

/* Opciones de PDO para MySQL (incluye SSL si está configurado) */
function db_options(array $extra = []): array {
    $opts = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 10] + $extra;
    if (!DB_SSL) return $opts;
    $mysql = class_exists('Pdo\\Mysql');   // PHP 8.4+ usa constantes de Pdo\Mysql
    $ATTR_CA = $mysql ? constant('Pdo\\Mysql::ATTR_SSL_CA') : PDO::MYSQL_ATTR_SSL_CA;
    $ATTR_VERIFY = $mysql ? constant('Pdo\\Mysql::ATTR_SSL_VERIFY_SERVER_CERT') : PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT;
    $ca = trim((string)gc_env('DB_SSL_CA'));
    $own = false;
    if ($ca !== '' && strpos($ca, '-----BEGIN') !== false) {
        // Certificado pegado como texto en la variable de entorno: se guarda en un archivo temporal
        $file = sys_get_temp_dir() . '/gotacero-db-ca.pem';
        if (!is_file($file) || file_get_contents($file) !== $ca) file_put_contents($file, $ca);
        $ca = $file;
    }
    if ($ca !== '') $own = true;
    else {
        // Sin CA propio: los certificados del sistema activan el cifrado
        foreach (['/etc/ssl/certs/ca-certificates.crt', '/etc/pki/tls/certs/ca-bundle.crt', '/etc/ssl/cert.pem'] as $f) if (is_file($f)) { $ca = $f; break; }
    }
    if ($ca !== '') $opts[$ATTR_CA] = $ca;
    // Aiven y otros firman con su propia CA: sin ella la conexión va cifrada pero sin validar
    // el certificado (igual que mysql --ssl-mode=REQUIRED). Con CA propio o GOTA_DB_SSL_STRICT=1 se valida.
    $opts[$ATTR_VERIFY] = $own || DB_SSL_STRICT;
    return $opts;
}

/* Roles y permisos (misma tabla que js/auth.js; aquí es la que realmente se aplica) */
const ROLES = [
    'direccion'      => ['*'],
    'administracion' => ['dashboard', 'consumo', 'fugas', 'fugas.manage', 'reportes', 'cisternas', 'medidores', 'metas', 'config.school', 'delete'],
    'mantenimiento'  => ['dashboard', 'consumo', 'fugas', 'fugas.manage', 'cisternas', 'medidores', 'mantenimiento'],
    'docente'        => ['dashboard', 'consumo', 'fugas'],
    'alumno'         => ['dashboard', 'fugas'],
];
