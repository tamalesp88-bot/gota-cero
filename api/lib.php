<?php
/* ==========================================================
   Gota Cero · Funciones del servidor
   Conexión, modelos (tabla ↔ JSON), validación, permisos,
   bitácora de auditoría y respaldos.
   ========================================================== */

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'lib.php') { http_response_code(403); exit; }

class ApiError extends Exception {
    public int $status;
    public function __construct(string $msg, int $status = 400) { parent::__construct($msg); $this->status = $status; }
}

/* ---------- Conexión ---------- */
function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    try {
        $pdo = new PDO('mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4', DB_USER, DB_PASS, db_options([
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]));
        $pdo->exec("SET time_zone = '" . date('P') . "'");
    } catch (PDOException $e) {
        error_log('GotaCero DB: ' . $e->getMessage());
        throw new ApiError('No se pudo conectar a la base de datos. Verifica que MySQL esté encendido (o la variable DATABASE_URL o GOTA_DB_* del servidor) y que se haya ejecutado api/install.php.', 503);
    }
    return $pdo;
}

function q(string $sql, array $params = []): PDOStatement {
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

function now_sql(): string { return date('Y-m-d H:i:s'); }

/* ---------- Respuestas ---------- */
function out(array $data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return [];
    $j = json_decode($raw, true);
    if (!is_array($j)) throw new ApiError('El cuerpo de la petición no es JSON válido.');
    return $j;
}

/* ==========================================================
   Modelos: campo JSON => [columna, tipo, reglas]
   Tipos: s (texto), email, enum, i (entero), ni (entero opcional),
          f (decimal), b (booleano), d (fecha), dt (fecha y hora),
          month (AAAA-MM), fk (id de otra tabla, opcional)
   ========================================================== */
function models(): array {
    return [
        'usuarios' => ['table' => 'usuarios', 'pk' => 'id_usuario', 'label' => 'Usuario', 'fields' => [
            'nombre' => ['nombre', 's', ['req' => 1, 'max' => 80]],
            'correo' => ['correo', 'email', ['req' => 1, 'max' => 120]],
            'rol'    => ['rol', 'enum', ['req' => 1, 'in' => array_keys(ROLES)]],
            'activo' => ['estado', 'b', []],
        ]],
        'cisternas' => ['table' => 'cisternas', 'pk' => 'id_cisterna', 'label' => 'Cisterna', 'fields' => [
            'nombre'    => ['nombre', 's', ['req' => 1, 'max' => 60]],
            'ubicacion' => ['ubicacion', 's', ['req' => 1, 'max' => 60]],
            'tipo'      => ['tipo', 'enum', ['in' => ['Cisterna', 'Tinaco']]],
            'capacidad' => ['capacidad', 'i', ['req' => 1, 'min' => 100, 'max' => 5000000]],
            'estado'    => ['estado', 'enum', ['in' => ['Activa', 'Inactiva']]],
        ]],
        'lecturas' => ['table' => 'lecturas', 'pk' => 'id_lectura', 'label' => 'Lectura de nivel', 'fields' => [
            'cisternaId' => ['id_cisterna', 'fk', ['req' => 1]],
            'fecha'      => ['fecha', 'dts', ['req' => 1, 'notFuture' => 1]],
            'nivel'      => ['nivel', 'f', ['req' => 1, 'min' => 0, 'max' => 100]],
            'usuarioId'  => ['id_usuario', 'fk', ['server' => 1]],
            'movimientoId' => ['id_movimiento', 'fk', ['server' => 1]],
        ]],
        'movimientos' => ['table' => 'movimientos', 'pk' => 'id_movimiento', 'label' => 'Movimiento de agua', 'fields' => [
            'fecha'         => ['fecha', 'dts', ['server' => 1]],
            'tipo'          => ['tipo', 'enum', ['req' => 1, 'in' => ['Traspaso', 'Llegada', 'Gasto']]],
            'origenId'      => ['id_origen', 'fk', []],
            'destinoId'     => ['id_destino', 'fk', []],
            'litros'        => ['litros', 'i', ['req' => 1, 'min' => 1, 'max' => 5000000]],
            'origenNombre'  => ['origen_nombre', 's', ['server' => 1]],
            'destinoNombre' => ['destino_nombre', 's', ['server' => 1]],
            'notas'         => ['notas', 's', ['max' => 300]],
            'usuarioId'     => ['id_usuario', 'fk', ['server' => 1]],
        ]],
        'consumos' => ['table' => 'consumos', 'pk' => 'id_consumo', 'label' => 'Consumo', 'fields' => [
            'fecha'          => ['fecha', 'd', ['req' => 1, 'notFuture' => 1]],
            'area'           => ['area', 's', ['req' => 1, 'max' => 80]],
            'medidorId'      => ['id_medidor', 'fk', []],
            'lecturaInicial' => ['lectura_inicial', 'ni', ['min' => 0, 'max' => 10000000000]],
            'lecturaFinal'   => ['lectura_final', 'ni', ['min' => 0, 'max' => 10000000000]],
            'litros'         => ['litros', 'i', ['req' => 1, 'min' => 1, 'max' => 500000]],
            'obs'            => ['observaciones', 's', ['max' => 1000]],
            'usuarioId'      => ['id_usuario', 'fk', ['server' => 1]],
            'creado'         => ['creado', 'dt', ['server' => 1]],
        ]],
        'medidores' => ['table' => 'medidores', 'pk' => 'id_medidor', 'label' => 'Medidor', 'fields' => [
            'codigo'         => ['codigo', 's', ['req' => 1, 'max' => 20]],
            'nombre'         => ['nombre', 's', ['req' => 1, 'max' => 80]],
            'tipo'           => ['tipo', 'enum', ['req' => 1, 'in' => ['Consumo', 'Entrada']]],
            'area'           => ['area', 's', ['max' => 80]],
            'ubicacion'      => ['ubicacion', 's', ['max' => 120]],
            'lecturaInicial' => ['lectura_inicial', 'i', ['req' => 1, 'min' => 0, 'max' => 10000000000]],
            'estado'         => ['estado', 'enum', ['req' => 1, 'in' => ['Activo', 'Inactivo', 'Dañado']]],
            'notas'          => ['notas', 's', ['max' => 500]],
        ]],
        'suministros' => ['table' => 'suministros', 'pk' => 'id_suministro', 'label' => 'Suministro', 'fields' => [
            'fecha'          => ['fecha', 'd', ['req' => 1, 'notFuture' => 1]],
            'medidorId'      => ['id_medidor', 'fk', []],
            'lecturaInicial' => ['lectura_inicial', 'ni', ['min' => 0, 'max' => 10000000000]],
            'lecturaFinal'   => ['lectura_final', 'ni', ['min' => 0, 'max' => 10000000000]],
            'litros'         => ['litros', 'i', ['req' => 1, 'min' => 1, 'max' => 5000000]],
            'costo'          => ['costo', 'f', ['min' => 0, 'max' => 100000000]],
            'notas'          => ['notas', 's', ['max' => 500]],
            'usuarioId'      => ['id_usuario', 'fk', ['server' => 1]],
        ]],
        'fugas' => ['table' => 'fugas', 'pk' => 'id_fuga', 'label' => 'Fuga', 'fields' => [
            'folio'        => ['folio', 'i', ['server' => 1]],
            'fecha'        => ['fecha_reporte', 'dt', ['server' => 1]],
            'ubicacion'    => ['ubicacion', 's', ['req' => 1, 'max' => 80]],
            'descripcion'  => ['descripcion', 's', ['req' => 1, 'min' => 5, 'max' => 500]],
            'prioridad'    => ['prioridad', 'enum', ['req' => 1, 'in' => ['Baja', 'Media', 'Alta']]],
            'foto'         => ['fotografia', 's', ['photo' => 1]],
            'estado'       => ['estado', 'enum', ['in' => ['Pendiente', 'En atención', 'Resuelta']]],
            'reportadoPor' => ['id_usuario', 'fk', ['server' => 1]],
            'atendida'     => ['fecha_atencion', 'dt', []],
            'resuelta'     => ['fecha_resolucion', 'dt', []],
            'notas'        => ['notas', 's', ['max' => 1000]],
        ]],
        'mantenimientos' => ['table' => 'mantenimientos', 'pk' => 'id_mantenimiento', 'label' => 'Mantenimiento', 'fields' => [
            'fecha'       => ['fecha', 'd', ['req' => 1]],
            'actividad'   => ['actividad', 's', ['req' => 1, 'max' => 120]],
            'responsable' => ['responsable', 's', ['req' => 1, 'max' => 80]],
            'estado'      => ['estado', 'enum', ['req' => 1, 'in' => ['Pendiente', 'En proceso', 'Completado']]],
            'fugaId'      => ['id_fuga', 'fk', []],
            'notas'       => ['observaciones', 's', ['max' => 1000]],
            'costo'       => ['costo', 'f', ['min' => 0, 'max' => 10000000]],
        ]],
        'metas' => ['table' => 'metas', 'pk' => 'id_meta', 'label' => 'Meta', 'fields' => [
            'periodo'        => ['periodo', 'month', ['req' => 1]],
            'porcentaje'     => ['porcentaje_reduccion', 'f', ['min' => 0, 'max' => 90]],
            'litrosObjetivo' => ['consumo_objetivo', 'i', ['req' => 1, 'min' => 1, 'max' => 100000000]],
            'notas'          => ['notas', 's', ['max' => 1000]],
        ]],
        'actividades' => ['table' => 'actividades', 'pk' => 'id_actividad', 'label' => 'Actividad', 'fields' => [
            'fecha'     => ['fecha', 'dt', ['server' => 1]],
            'texto'     => ['texto', 's', ['req' => 1, 'max' => 300]],
            'tipo'      => ['tipo', 's', ['max' => 20]],
            'usuarioId' => ['id_usuario', 'fk', ['server' => 1]],
        ]],
    ];
}

/* Permiso necesario por colección y operación ("a|b" = cualquiera de los dos) */
function perm_for(string $col, string $op): string {
    $P = [
        'usuarios'       => ['create' => 'usuarios', 'update' => 'usuarios', 'delete' => 'usuarios'],
        'cisternas'      => ['create' => 'delete', 'update' => 'delete', 'delete' => 'delete'],
        'lecturas'       => ['create' => 'cisternas', 'update' => 'delete', 'delete' => 'delete'],
        'movimientos'    => ['create' => 'cisternas', 'update' => 'nadie', 'delete' => 'delete'],
        'consumos'       => ['create' => 'consumo', 'update' => 'consumo', 'delete' => 'delete'],
        'medidores'      => ['create' => 'delete', 'update' => 'delete', 'delete' => 'delete'],
        'suministros'    => ['create' => 'medidores', 'update' => 'delete', 'delete' => 'delete'],
        'fugas'          => ['create' => 'fugas', 'update' => 'fugas.manage', 'delete' => 'delete'],
        'mantenimientos' => ['create' => 'mantenimiento|fugas.manage', 'update' => 'mantenimiento|fugas.manage', 'delete' => 'delete'],
        'metas'          => ['create' => 'metas', 'update' => 'metas', 'delete' => 'metas'],
        'actividades'    => ['create' => 'dashboard', 'update' => 'nadie', 'delete' => 'nadie'],
    ];
    return $P[$col][$op] ?? 'nadie';
}

function can(array $user, string $perm): bool {
    $p = ROLES[$user['rol']] ?? [];
    if (in_array('*', $p, true)) return true;
    foreach (explode('|', $perm) as $one) if (in_array($one, $p, true)) return true;
    return false;
}

function require_perm(array $user, string $perm): void {
    if (!can($user, $perm)) throw new ApiError('No tienes permiso para realizar esta operación.', 403);
}

/* ---------- Conversión de valores ---------- */
function to_db($v, string $type) {
    if ($v === '' || $v === null) {
        if (in_array($type, ['s', 'email', 'enum'], true)) return $type === 's' ? null : '';
        return null;
    }
    switch ($type) {
        case 'i': case 'ni': return (int)$v;
        case 'f': return (float)$v;
        case 'b': return $v ? 1 : 0;
        case 'dt': return str_replace('T', ' ', substr((string)$v, 0, 16)) . ':00';
        case 'dts': { $v = str_replace('T', ' ', (string)$v); return strlen($v) >= 19 ? substr($v, 0, 19) : substr($v, 0, 16) . ':00'; }
        default: return is_string($v) ? trim($v) : $v;
    }
}

function from_db($v, string $type) {
    if ($v === null) return in_array($type, ['b'], true) ? false : '';
    switch ($type) {
        case 'i': case 'ni': return (int)$v;
        case 'f': return (float)$v;
        case 'b': return (bool)(int)$v;
        case 'dt': return str_replace(' ', 'T', substr((string)$v, 0, 16));
        case 'dts': return str_replace(' ', 'T', substr((string)$v, 0, 19));
        case 'd': return substr((string)$v, 0, 10);
        default: return (string)$v;
    }
}

function row_to_json(string $col, array $row): array {
    $m = models()[$col];
    $o = ['id' => $row[$m['pk']]];
    foreach ($m['fields'] as $key => [$column, $type]) $o[$key] = from_db($row[$column] ?? null, $type);
    return $o;
}

/* ---------- Validación (RNF Integridad) ---------- */
function validate_fields(string $col, array $in, bool $creating): array {
    $m = models()[$col];
    $clean = [];
    foreach ($m['fields'] as $key => [$column, $type, $r]) {
        if (!empty($r['server'])) continue;                 // los asigna el servidor
        $present = array_key_exists($key, $in);
        if (!$present) {
            if ($creating && !empty($r['req'])) throw new ApiError("Falta el campo obligatorio \"$key\".", 422);
            continue;
        }
        $v = $in[$key];
        if (is_string($v)) $v = trim($v);
        $empty = ($v === '' || $v === null);
        if ($empty && !empty($r['req'])) throw new ApiError("El campo \"$key\" es obligatorio.", 422);
        if (!$empty) {
            switch ($type) {
                case 'i': case 'ni': case 'f':
                    if (!is_numeric($v)) throw new ApiError("El campo \"$key\" debe ser numérico.", 422);
                    if (($type === 'i' || $type === 'ni') && floor((float)$v) != (float)$v) throw new ApiError("El campo \"$key\" debe ser un número entero.", 422);
                    if (isset($r['min']) && $v < $r['min']) throw new ApiError("El campo \"$key\" debe ser mayor o igual a {$r['min']}.", 422);
                    if (isset($r['max']) && $v > $r['max']) throw new ApiError("El campo \"$key\" debe ser menor o igual a {$r['max']}.", 422);
                    break;
                case 'email':
                    if (!filter_var($v, FILTER_VALIDATE_EMAIL)) throw new ApiError('El correo no es válido.', 422);
                    $v = strtolower($v);
                    break;
                case 'enum':
                    if (!in_array($v, $r['in'], true)) throw new ApiError("Valor no permitido en \"$key\".", 422);
                    break;
                case 'd':
                    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) || !strtotime($v)) throw new ApiError("Fecha no válida en \"$key\".", 422);
                    if (!empty($r['notFuture']) && $v > date('Y-m-d')) throw new ApiError('La fecha no puede ser futura.', 422);
                    break;
                case 'dt': case 'dts':
                    if (!preg_match('/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/', $v)) throw new ApiError("Fecha y hora no válidas en \"$key\".", 422);
                    if (!empty($r['notFuture']) && str_replace(' ', 'T', substr($v, 0, 16)) > date('Y-m-d\TH:i', time() + 300)) throw new ApiError('La fecha no puede ser futura.', 422);
                    break;
                case 'month':
                    if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $v)) throw new ApiError('El mes no es válido (AAAA-MM).', 422);
                    break;
                case 's':
                    if (!is_string($v)) $v = (string)$v;
                    if (empty($r['photo'])) {
                        if (isset($r['max']) && mb_strlen($v) > $r['max']) throw new ApiError("El campo \"$key\" es demasiado largo (máx. {$r['max']}).", 422);
                        if (isset($r['min']) && mb_strlen($v) < $r['min']) throw new ApiError("El campo \"$key\" es demasiado corto (mín. {$r['min']}).", 422);
                    }
                    break;
                case 'fk':
                    if (!preg_match('/^[A-Za-z0-9_-]{1,40}$/', (string)$v)) throw new ApiError("Referencia no válida en \"$key\".", 422);
                    break;
            }
        }
        $clean[$key] = $v;
    }
    return $clean;
}

/* ---------- Fotografías de fugas (RF-10) ---------- */
function save_photo(string $id, string $data): string {
    if ($data === '' || strpos($data, 'data:') !== 0) {
        // Se conserva una ruta ya guardada; cualquier otra cosa se descarta
        return preg_match('#^api/uploads/[A-Za-z0-9_-]+\.(jpg|png)$#', $data) ? $data : '';
    }
    if (!preg_match('#^data:image/(jpeg|png);base64,(.+)$#s', $data, $mm)) throw new ApiError('La fotografía debe ser PNG o JPG.', 422);
    $bin = base64_decode($mm[2], true);
    if ($bin === false || strlen($bin) > MAX_PHOTO_MB * 1024 * 1024) throw new ApiError('La fotografía no es válida o supera ' . MAX_PHOTO_MB . ' MB.', 422);
    $info = @getimagesizefromstring($bin);
    if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true)) throw new ApiError('El archivo no es una imagen válida.', 422);
    $dir = __DIR__ . '/uploads';
    if (!is_dir($dir)) mkdir($dir, 0775, true);
    $ext = $info[2] === IMAGETYPE_PNG ? 'png' : 'jpg';
    $name = preg_replace('/[^A-Za-z0-9_-]/', '', $id) . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    file_put_contents("$dir/$name", $bin);
    return "api/uploads/$name";
}

/* ---------- Bitácora de auditoría (RF-20) ---------- */
function audit(?array $user, string $accion, ?string $entidad = null, ?string $idReg = null, string $detalle = ''): void {
    try {
        q('INSERT INTO bitacora (fecha, id_usuario, usuario_nombre, accion, entidad, id_registro, detalle, ip) VALUES (?,?,?,?,?,?,?,?)', [
            now_sql(), $user['id'] ?? null, $user['nombre'] ?? null, $accion, $entidad, $idReg, mb_substr($detalle, 0, 2000), $_SERVER['REMOTE_ADDR'] ?? null,
        ]);
    } catch (Throwable $e) { /* la bitácora nunca debe impedir la operación */ }
}

function describe(array $data): string {
    $parts = [];
    foreach ($data as $k => $v) {
        if (in_array($k, ['id', 'password', 'passHash', 'salt', 'foto'], true)) continue;
        if (is_bool($v)) $v = $v ? 'sí' : 'no';
        if (is_array($v)) $v = json_encode($v, JSON_UNESCAPED_UNICODE);
        $parts[] = "$k: " . mb_substr((string)$v, 0, 80);
    }
    return implode(' · ', $parts);
}

/* ---------- Configuración (clave / valor) ---------- */
function get_settings(): array {
    $s = [];
    foreach (q('SELECT clave, valor FROM configuracion')->fetchAll() as $r) $s[$r['clave']] = json_decode($r['valor'], true);
    return $s;
}

function put_settings(array $in): array {
    $num = ['alumnos' => [1, 100000], 'trabajadores' => [0, 100000], 'tarifaM3' => [0, 10000], 'diasSinLectura' => [1, 60], 'umbralPerdidas' => [1, 90],
            'lineaBase' => [1, 10000000], 'metaDiaria' => [1, 10000000], 'umbralNivelBajo' => [1, 99], 'umbralConsumo' => [1.05, 10]];
    $clean = [];
    foreach ($in as $k => $v) {
        if (isset($num[$k])) {
            if (!is_numeric($v) || $v < $num[$k][0] || $v > $num[$k][1]) throw new ApiError("Valor fuera de rango en \"$k\".", 422);
            $clean[$k] = $v + 0;
        } elseif ($k === 'escuela') {
            $v = trim((string)$v);
            if ($v === '' || mb_strlen($v) > 80) throw new ApiError('Nombre de escuela no válido.', 422);
            $clean[$k] = $v;
        } elseif ($k === 'areas' || $k === 'ubicaciones') {
            if (!is_array($v) || !count($v)) throw new ApiError("La lista \"$k\" no puede estar vacía.", 422);
            $clean[$k] = array_values(array_unique(array_map(fn($x) => mb_substr(trim((string)$x), 0, 80), $v)));
        } elseif ($k === 'caudalFuga') {
            if (!is_array($v)) throw new ApiError('Caudal de fuga no válido.', 422);
            $clean[$k] = ['Baja' => max(0, (float)($v['Baja'] ?? 0)), 'Media' => max(0, (float)($v['Media'] ?? 0)), 'Alta' => max(0, (float)($v['Alta'] ?? 0))];
        }
        // las claves desconocidas se ignoran
    }
    foreach ($clean as $k => $v) {
        q('INSERT INTO configuracion (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)', [$k, json_encode($v, JSON_UNESCAPED_UNICODE)]);
    }
    return $clean;
}

/* ---------- Respaldos (RNF Respaldo) ---------- */
function dump_all(): array {
    $out = ['version' => 3, 'exportado' => date('c'), 'settings' => get_settings()];
    foreach (models() as $col => $m) {
        $rows = q("SELECT * FROM {$m['table']}")->fetchAll();
        $out[$col] = array_map(function ($r) use ($col) {
            $o = row_to_json($col, $r);
            if ($col === 'usuarios') $o['passHash'] = $r['contrasena'];
            return $o;
        }, $rows);
    }
    return $out;
}

function auto_backup(): void {
    $dir = __DIR__ . '/backups';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true)) return;
    $files = glob("$dir/respaldo_*.json") ?: [];
    sort($files);
    $last = end($files);
    if ($last && filemtime($last) > time() - BACKUP_EVERY_HOURS * 3600) return;
    try {
        file_put_contents("$dir/respaldo_" . date('Ymd_His') . '.json', json_encode(dump_all(), JSON_UNESCAPED_UNICODE));
        $files = glob("$dir/respaldo_*.json") ?: [];
        sort($files);
        while (count($files) > BACKUP_KEEP) @unlink(array_shift($files));
    } catch (Throwable $e) { /* sin respaldo esta vez */ }
}

/** Inserta un registro tal cual (usado al restaurar respaldos o cargar la demostración). */
function raw_insert(string $col, array $o): void {
    $m = models()[$col];
    $cols = [$m['pk']]; $vals = [preg_replace('/[^A-Za-z0-9_-]/', '', (string)($o['id'] ?? '')) ?: uniqid($col[0])];
    foreach ($m['fields'] as $key => [$column, $type]) {
        if (!array_key_exists($key, $o)) continue;
        $v = $o[$key];
        if ($col === 'fugas' && $key === 'estado' && $v === 'Abierta') $v = 'Pendiente';
        if ($col === 'fugas' && $key === 'foto') $v = save_photo($vals[0], (string)$v);
        if (in_array($key, ['fecha', 'atendida', 'resuelta', 'creado'], true) && ($type === 'dt' || $type === 'dts') && $v !== '' && $v !== null && strlen((string)$v) === 10) $v .= 'T00:00';
        $cols[] = $column; $vals[] = to_db($v, $type);
    }
    if ($col === 'consumos') { $cols[] = 'periodo'; $vals[] = substr((string)$o['fecha'], 0, 7); }
    if ($col === 'fugas' && empty($o['fecha'])) { $cols[] = 'fecha_reporte'; $vals[] = now_sql(); }
    if ($col === 'actividades' && empty($o['fecha'])) { $cols[] = 'fecha'; $vals[] = now_sql(); }
    if ($col === 'usuarios') {
        $hash = '';
        if (!empty($o['password'])) $hash = password_hash((string)$o['password'], PASSWORD_DEFAULT);
        elseif (!empty($o['passHash']) && preg_match('/^\$2[aby]\$/', $o['passHash'])) $hash = $o['passHash'];
        else $hash = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT); // sin contraseña utilizable: Dirección debe asignar una
        $cols[] = 'contrasena'; $vals[] = $hash;
    }
    $ph = implode(',', array_fill(0, count($cols), '?'));
    q("INSERT INTO {$m['table']} (" . implode(',', $cols) . ") VALUES ($ph)", $vals);
}
