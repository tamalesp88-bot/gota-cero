<?php
/* ==========================================================
   Gota Cero · API REST (PHP + MySQL)

   Todas las rutas usan  api/index.php?r=<recurso>[&id=<id>]
   (no requiere mod_rewrite). Respuestas en JSON: {ok, data | error}.

   Públicas:   GET ping · POST login · POST register
   Con sesión (cabecera X-Auth-Token):
     GET  me | data | bitacora | backup
     POST logout | restore | clear
     PUT  settings
     GET|POST|PUT|DELETE  usuarios, cisternas, lecturas, medidores,
                          consumos, suministros, fugas,
                          mantenimientos, metas, actividades
   Ver docs/04_API.md para el detalle.
   ========================================================== */

require __DIR__ . '/config.php';
require __DIR__ . '/lib.php';

header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');

$r = $_GET['r'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (string)$_GET['id'] : null;

try {
    if ($r === 'ping') {
        $dbOk = true;
        try { db(); } catch (Throwable $e) { $dbOk = false; }
        out(['ok' => true, 'app' => APP_ID, 'version' => API_VERSION, 'db' => $dbOk, 'hora' => date('c')]);
    }

    if ($r === 'login' && $method === 'POST') login();
    if ($r === 'register' && $method === 'POST') register();

    $user = current_user();
    auto_backup();

    switch ($r) {
        case 'me':       out(['ok' => true, 'user' => public_user($user, $user)]);
        case 'logout':   logout($user);
        case 'data':     if ($method === 'GET') all_data($user); break;
        case 'settings':
            if ($method !== 'PUT') break;
            require_perm($user, 'config.school');
            $saved = put_settings(body());
            audit($user, 'modificar', 'Configuración', null, describe($saved));
            out(['ok' => true, 'data' => $saved]);
        case 'bitacora':
            require_perm($user, 'bitacora');
            $rows = q('SELECT fecha, id_usuario, usuario_nombre, accion, entidad, id_registro, detalle FROM bitacora ORDER BY id_bitacora DESC LIMIT 2000')->fetchAll();
            out(['ok' => true, 'data' => array_map(fn($b) => [
                'fecha' => from_db($b['fecha'], 'dt'), 'usuarioId' => $b['id_usuario'] ?? '', 'usuario' => $b['usuario_nombre'] ?? 'Sistema',
                'accion' => $b['accion'], 'entidad' => $b['entidad'] ?? '', 'detalle' => trim(($b['id_registro'] ? "[{$b['id_registro']}] " : '') . ($b['detalle'] ?? '')),
            ], $rows)]);
        case 'backup':
            require_perm($user, 'bitacora');
            audit($user, 'respaldo', null, null, 'Descargó un respaldo completo');
            out(['ok' => true, 'data' => dump_all()]);
        case 'restore':
            if ($method !== 'POST') break;
            require_perm($user, 'bitacora');
            restore(body(), $user);
        case 'clear':
            if ($method !== 'POST') break;
            require_perm($user, 'bitacora');
            db()->beginTransaction();
            foreach (['mantenimientos', 'lecturas', 'movimientos', 'consumos', 'suministros', 'fugas', 'metas', 'actividades'] as $t) q("DELETE FROM $t");
            db()->commit();
            audit($user, 'eliminar', 'Datos operativos', null, 'Borró todos los datos operativos');
            out(['ok' => true]);
        default:
            if (isset(models()[$r])) crud($r, $method, $id, $user);
    }
    throw new ApiError('Ruta no encontrada.', 404);
} catch (ApiError $e) {
    try { if (db()->inTransaction()) db()->rollBack(); } catch (Throwable $x) { /* sin conexión */ }
    out(['ok' => false, 'error' => $e->getMessage()], $e->status);
} catch (PDOException $e) {
    if (db()->inTransaction()) db()->rollBack();
    $code = $e->errorInfo[1] ?? 0;
    if ($code == 1062) out(['ok' => false, 'error' => 'Ya existe un registro con ese valor (duplicado).'], 409);
    if ($code == 1452) out(['ok' => false, 'error' => 'El registro hace referencia a un elemento que no existe.'], 422);
    if ($code == 3819 || $code == 4025) out(['ok' => false, 'error' => 'Los datos no cumplen las reglas de la base de datos.'], 422);
    error_log('[GotaCero] ' . $e->getMessage());
    out(['ok' => false, 'error' => 'Error en la base de datos.'], 500);
} catch (Throwable $e) {
    error_log('[GotaCero] ' . $e->getMessage());
    out(['ok' => false, 'error' => 'Error interno del servidor.'], 500);
}

/* ==========================================================
   Sesión
   ========================================================== */
function login(): void {
    $in = body();
    $correo = strtolower(trim((string)($in['correo'] ?? '')));
    $pass = (string)($in['password'] ?? '');
    if ($correo === '' || $pass === '') throw new ApiError('Escribe tu correo y contraseña.', 422);
    $u = q('SELECT * FROM usuarios WHERE correo = ?', [$correo])->fetch();
    if (!$u || !password_verify($pass, $u['contrasena'])) {
        audit(null, 'login fallido', 'Usuario', null, "Correo: $correo");
        usleep(400000); // frena intentos por fuerza bruta
        throw new ApiError('Correo o contraseña incorrectos.', 401);
    }
    if (!(int)$u['estado']) throw new ApiError('Tu cuenta está desactivada. Contacta a Dirección.', 403);
    if (password_needs_rehash($u['contrasena'], PASSWORD_DEFAULT)) {
        q('UPDATE usuarios SET contrasena = ? WHERE id_usuario = ?', [password_hash($pass, PASSWORD_DEFAULT), $u['id_usuario']]);
    }
    $user = ['id' => $u['id_usuario'], 'nombre' => $u['nombre'], 'correo' => $u['correo'], 'rol' => $u['rol'], 'activo' => true];
    audit($user, 'login', 'Usuario', $u['id_usuario'], 'Inicio de sesión');
    out(['ok' => true, 'token' => new_session($u['id_usuario']), 'user' => $user]);
}

function new_session(string $userId): string {
    $token = bin2hex(random_bytes(32));
    q('DELETE FROM sesiones WHERE expira < ?', [now_sql()]);
    q('INSERT INTO sesiones (token_hash, id_usuario, expira) VALUES (?, ?, ?)', [hash('sha256', $token), $userId, date('Y-m-d H:i:s', time() + SESSION_HOURS * 3600)]);
    return $token;
}

/** Registro público: crea una cuenta con el rol más bajo (Alumno). Dirección puede cambiar el rol después. */
function register(): void {
    $in = body();
    $nombre = trim(preg_replace('/\s+/u', ' ', (string)($in['nombre'] ?? '')));
    $correo = strtolower(trim((string)($in['correo'] ?? '')));
    $pass = (string)($in['password'] ?? '');
    if (mb_strlen($nombre) < 3 || mb_strlen($nombre) > 80) throw new ApiError('Escribe tu nombre completo (3 a 80 caracteres).', 422);
    if (!filter_var($correo, FILTER_VALIDATE_EMAIL) || strlen($correo) > 120) throw new ApiError('Escribe un correo válido.', 422);
    if (mb_strlen($pass) < 6) throw new ApiError('La contraseña debe tener al menos 6 caracteres.', 422);
    if (mb_strlen($pass) > 200) throw new ApiError('La contraseña es demasiado larga.', 422);
    if (q('SELECT 1 FROM usuarios WHERE correo = ?', [$correo])->fetchColumn()) {
        usleep(300000);
        throw new ApiError('Ya existe una cuenta con ese correo. Inicia sesión.', 409);
    }
    $id = uniqid('u');
    q('INSERT INTO usuarios (id_usuario, nombre, correo, contrasena, rol, estado) VALUES (?,?,?,?,?,1)',
        [$id, $nombre, $correo, password_hash($pass, PASSWORD_DEFAULT), 'alumno']);
    $user = ['id' => $id, 'nombre' => $nombre, 'correo' => $correo, 'rol' => 'alumno', 'activo' => true];
    audit($user, 'crear', 'Usuario', $id, 'Registro de cuenta nueva (Alumno)');
    out(['ok' => true, 'token' => new_session($id), 'user' => $user], 201);
}

function current_user(): array {
    $token = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if (!preg_match('/^[a-f0-9]{64}$/', $token)) throw new ApiError('Debes iniciar sesión.', 401);
    $h = hash('sha256', $token);
    $u = q('SELECT u.* FROM sesiones s JOIN usuarios u ON u.id_usuario = s.id_usuario WHERE s.token_hash = ? AND s.expira > ?', [$h, now_sql()])->fetch();
    if (!$u || !(int)$u['estado']) throw new ApiError('Tu sesión expiró. Vuelve a iniciar sesión.', 401);
    q('UPDATE sesiones SET expira = ? WHERE token_hash = ?', [date('Y-m-d H:i:s', time() + SESSION_HOURS * 3600), $h]);
    return ['id' => $u['id_usuario'], 'nombre' => $u['nombre'], 'correo' => $u['correo'], 'rol' => $u['rol'], 'activo' => true, 'token_hash' => $h];
}

function logout(array $user): void {
    q('DELETE FROM sesiones WHERE token_hash = ?', [$user['token_hash']]);
    audit($user, 'logout', 'Usuario', $user['id'], 'Cierre de sesión');
    out(['ok' => true]);
}

/** Datos de un usuario visibles para quien consulta (sin contraseña; correo solo para Dirección o uno mismo). */
function public_user(array $u, array $viewer): array {
    $o = ['id' => $u['id'], 'nombre' => $u['nombre'], 'rol' => $u['rol'], 'activo' => (bool)$u['activo']];
    if (can($viewer, 'usuarios') || $viewer['id'] === $u['id']) $o['correo'] = $u['correo'];
    return $o;
}

/* ==========================================================
   Carga inicial: todos los datos que el usuario puede ver
   ========================================================== */
function all_data(array $user): void {
    $data = ['settings' => get_settings()];
    foreach (models() as $col => $m) {
        $sql = "SELECT * FROM {$m['table']}";
        $params = [];
        if ($col === 'fugas' && !can($user, 'fugas.manage')) { $sql .= ' WHERE id_usuario = ?'; $params[] = $user['id']; }
        if ($col === 'actividades') $sql .= ' ORDER BY fecha DESC LIMIT 500';
        $rows = array_map(fn($r) => row_to_json($col, $r), q($sql, $params)->fetchAll());
        if ($col === 'usuarios') $rows = array_map(fn($u) => public_user($u, $user), $rows);
        $data[$col] = $rows;
    }
    out(['ok' => true, 'data' => $data]);
}

/* ==========================================================
   CRUD genérico con validación, permisos y bitácora
   ========================================================== */
function crud(string $col, string $method, ?string $id, array $user): void {
    $m = models()[$col];
    $find = function (string $id) use ($m) {
        return q("SELECT * FROM {$m['table']} WHERE {$m['pk']} = ?", [$id])->fetch();
    };

    if ($method === 'GET') {
        if ($id) {
            $row = $find($id);
            if (!$row) throw new ApiError('No encontrado.', 404);
            if ($col === 'fugas' && !can($user, 'fugas.manage') && $row['id_usuario'] !== $user['id']) throw new ApiError('No encontrado.', 404);
            $o = row_to_json($col, $row);
            out(['ok' => true, 'data' => $col === 'usuarios' ? public_user($o, $user) : $o]);
        }
        $sql = "SELECT * FROM {$m['table']}"; $p = [];
        if ($col === 'fugas' && !can($user, 'fugas.manage')) { $sql .= ' WHERE id_usuario = ?'; $p[] = $user['id']; }
        $rows = array_map(fn($r) => row_to_json($col, $r), q($sql, $p)->fetchAll());
        if ($col === 'usuarios') $rows = array_map(fn($u) => public_user($u, $user), $rows);
        out(['ok' => true, 'data' => $rows]);
    }

    $in = $method === 'DELETE' ? [] : body();

    /* ----- Alta ----- */
    if ($method === 'POST') {
        require_perm($user, perm_for($col, 'create'));
        if ($col === 'movimientos') water_move($in, $user);
        $v = validate_fields($col, $in, true);
        $newId = (isset($in['id']) && preg_match('/^[A-Za-z0-9_-]{1,40}$/', (string)$in['id'])) ? $in['id'] : uniqid($col[0]);
        if ($find($newId)) $newId = uniqid($col[0]);
        $extra = [];
        switch ($col) {
            case 'usuarios':
                $pass = (string)($in['password'] ?? '');
                if (mb_strlen($pass) < 6) throw new ApiError('La contraseña debe tener al menos 6 caracteres.', 422);
                $extra['contrasena'] = password_hash($pass, PASSWORD_DEFAULT);
                if (!array_key_exists('activo', $v)) $v['activo'] = true;
                break;
            case 'consumos':
                check_meter($v);
                check_sequence('consumos', $v);
                $extra['periodo'] = substr($v['fecha'], 0, 7);
                $extra['id_usuario'] = $user['id']; $extra['creado'] = now_sql();
                break;
            case 'suministros':
                check_meter($v);
                check_sequence('suministros', $v);
                $extra['id_usuario'] = $user['id'];
                break;
            case 'medidores':
                check_meter_def($v, null);
                break;
            case 'lecturas':
                $extra['id_usuario'] = $user['id'];
                break;
            case 'fugas':
                // HU-06: el servidor asigna número de reporte, fecha/hora, usuario y estado "Pendiente"
                $extra['fecha_reporte'] = now_sql(); $extra['id_usuario'] = $user['id'];
                $v['estado'] = 'Pendiente'; $v['atendida'] = ''; $v['resuelta'] = '';
                $v['foto'] = save_photo($newId, (string)($v['foto'] ?? ''));
                break;
            case 'actividades':
                $extra['fecha'] = now_sql(); $extra['id_usuario'] = $user['id'];
                break;
        }
        $cols = [$m['pk']]; $vals = [$newId];
        foreach ($v as $key => $val) { [$column, $type] = $m['fields'][$key]; $cols[] = $column; $vals[] = to_db($val, $type); }
        foreach ($extra as $c => $val) { $cols[] = $c; $vals[] = $val; }
        q("INSERT INTO {$m['table']} (" . implode(',', $cols) . ') VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')', $vals);
        $saved = row_to_json($col, $find($newId));
        if ($col !== 'actividades') audit($user, 'crear', $m['label'], $newId, describe($saved));
        out(['ok' => true, 'data' => $col === 'usuarios' ? public_user($saved, $user) : $saved], 201);
    }

    if (!$id) throw new ApiError('Falta el identificador (id).', 422);
    $row = $find($id);
    if (!$row) throw new ApiError('El registro no existe (quizá alguien más lo eliminó).', 404);

    /* ----- Cambio ----- */
    if ($method === 'PUT') {
        $self = $col === 'usuarios' && $id === $user['id'];
        if ($self && !can($user, 'usuarios')) {
            // Cualquier usuario puede cambiar su propio nombre y contraseña, nada más
            $in = array_intersect_key($in, ['nombre' => 1, 'password' => 1]);
        } else {
            require_perm($user, perm_for($col, 'update'));
        }
        if ($col === 'consumos' && !can($user, 'delete') && $row['id_usuario'] !== $user['id']) throw new ApiError('Solo puedes editar tus propios registros.', 403);
        $v = validate_fields($col, $in, false);
        $extra = [];
        if ($col === 'usuarios') {
            if (!empty($in['password'])) {
                if (mb_strlen((string)$in['password']) < 6) throw new ApiError('La contraseña debe tener al menos 6 caracteres.', 422);
                $extra['contrasena'] = password_hash((string)$in['password'], PASSWORD_DEFAULT);
            }
            $willBeDirector = ($v['rol'] ?? $row['rol']) === 'direccion' && (array_key_exists('activo', $v) ? $v['activo'] : (int)$row['estado']);
            if ($row['rol'] === 'direccion' && !$willBeDirector && active_directors($id) === 0) throw new ApiError('Debe quedar al menos un usuario de Dirección activo.', 422);
            if ($self && array_key_exists('activo', $v) && !$v['activo']) throw new ApiError('No puedes desactivar tu propia cuenta.', 422);
        }
        if ($col === 'medidores') check_meter_def(array_merge(row_to_json($col, $row), $v), $id);
        if ($col === 'suministros') check_meter(array_merge(row_to_json($col, $row), $v));
        if ($col === 'consumos') {
            $merged = array_merge(row_to_json($col, $row), $v);
            check_meter($merged);
            if (isset($v['fecha'])) $extra['periodo'] = substr($v['fecha'], 0, 7);
        }
        if ($col === 'fugas' && array_key_exists('foto', $v)) $v['foto'] = save_photo($id, (string)$v['foto']);
        $sets = []; $vals = [];
        foreach ($v as $key => $val) { [$column, $type] = $m['fields'][$key]; $sets[] = "$column = ?"; $vals[] = to_db($val, $type); }
        foreach ($extra as $c => $val) { $sets[] = "$c = ?"; $vals[] = $val; }
        if ($sets) { $vals[] = $id; q("UPDATE {$m['table']} SET " . implode(', ', $sets) . " WHERE {$m['pk']} = ?", $vals); }
        if ($col === 'usuarios' && !empty($v) && array_key_exists('activo', $v) && !$v['activo']) q('DELETE FROM sesiones WHERE id_usuario = ?', [$id]);
        $saved = row_to_json($col, $find($id));
        audit($user, 'modificar', $m['label'], $id, describe($v) . (isset($extra['contrasena']) ? ' · contraseña actualizada' : ''));
        out(['ok' => true, 'data' => $col === 'usuarios' ? public_user($saved, $user) : $saved]);
    }

    /* ----- Baja ----- */
    if ($method === 'DELETE') {
        require_perm($user, perm_for($col, 'delete'));
        if ($col === 'usuarios') {
            if ($id === $user['id']) throw new ApiError('No puedes eliminar tu propia cuenta.', 422);
            if ($row['rol'] === 'direccion' && (int)$row['estado'] && active_directors($id) === 0) throw new ApiError('Debe quedar al menos un usuario de Dirección activo.', 422);
        }
        $before = row_to_json($col, $row);
        q("DELETE FROM {$m['table']} WHERE {$m['pk']} = ?", [$id]);
        if ($col === 'fugas' && !empty($row['fotografia'])) @unlink(__DIR__ . '/uploads/' . basename($row['fotografia']));
        audit($user, 'eliminar', $m['label'], $id, describe($before));
        out(['ok' => true]);
    }

    throw new ApiError('Método no permitido.', 405);
}

/** RF-06: si hay lecturas de medidor, el consumo debe ser final − inicial. */
function check_meter(array $v): void {
    $ini = $v['lecturaInicial'] ?? ''; $fin = $v['lecturaFinal'] ?? '';
    if (($ini === '' || $ini === null) !== ($fin === '' || $fin === null)) throw new ApiError('Captura ambas lecturas del medidor o ninguna.', 422);
    if ($ini === '' || $ini === null) return;
    if ($fin <= $ini) throw new ApiError('La lectura final debe ser mayor que la inicial.', 422);
    if ((int)$v['litros'] !== (int)$fin - (int)$ini) throw new ApiError('El consumo no coincide con las lecturas del medidor.', 422);
}

/** La lectura inicial de un medidor no puede ser menor que su última lectura registrada. */
function check_sequence(string $table, array $v): void {
    $mid = $v['medidorId'] ?? '';
    if ($mid === '' || $mid === null) return;
    $med = q('SELECT tipo, lectura_inicial, estado FROM medidores WHERE id_medidor = ?', [$mid])->fetch();
    if (!$med) throw new ApiError('El medidor indicado no existe.', 422);
    if ($med['estado'] === 'Inactivo') throw new ApiError('El medidor está inactivo.', 422);
    if (($table === 'suministros') !== ($med['tipo'] === 'Entrada')) throw new ApiError($table === 'suministros' ? 'Los suministros se registran en un medidor de entrada.' : 'Los consumos se registran en un submedidor de consumo.', 422);
    $ini = $v['lecturaInicial'] ?? '';
    if ($ini === '' || $ini === null) throw new ApiError('Con medidor, captura la lectura inicial y la final.', 422);
    $last = q("SELECT MAX(lectura_final) FROM $table WHERE id_medidor = ?", [$mid])->fetchColumn();
    $prev = max((int)$med['lectura_inicial'], (int)($last ?? 0));
    if ((int)$ini < $prev) throw new ApiError('La lectura inicial no puede ser menor que la última lectura del medidor (' . number_format($prev) . ').', 422);
}

/** Reglas del catálogo de medidores: código único y área obligatoria en submedidores. */
function check_meter_def(array $v, ?string $id): void {
    if (($v['tipo'] ?? '') === 'Consumo' && trim((string)($v['area'] ?? '')) === '') throw new ApiError('Indica el área que mide el submedidor.', 422);
    $dup = q('SELECT COUNT(*) FROM medidores WHERE codigo = ? AND id_medidor <> ?', [$v['codigo'] ?? '', $id ?? ''])->fetchColumn();
    if ((int)$dup) throw new ApiError('Ya existe un medidor con ese código.', 422);
}

/* ==========================================================
   Movimientos de agua: traspaso, llegada y gasto
   El nivel de cada depósito es su última lectura; cada movimiento
   genera lecturas nuevas con el nivel resultante.
   ========================================================== */
function tank_liters(array $tank): float {
    $l = q('SELECT nivel FROM lecturas WHERE id_cisterna = ? ORDER BY fecha DESC, id_lectura DESC LIMIT 1', [$tank['id_cisterna']])->fetch();
    return $l ? round((float)$l['nivel'] * (int)$tank['capacidad'] / 100, 2) : 0.0;
}

function water_move(array $in, array $user): void {
    $v = validate_fields('movimientos', $in, true);
    $tipo = $v['tipo']; $litros = (int)$v['litros'];
    $needO = $tipo !== 'Llegada'; $needD = $tipo !== 'Gasto';
    $oid = $needO ? (string)($v['origenId'] ?? '') : ''; $did = $needD ? (string)($v['destinoId'] ?? '') : '';
    if ($needO && $oid === '') throw new ApiError($tipo === 'Gasto' ? 'Elige el depósito del que se gastó el agua.' : 'Elige el depósito que entrega el agua.', 422);
    if ($needD && $did === '') throw new ApiError($tipo === 'Llegada' ? 'Elige el depósito que recibió el agua.' : 'Elige el depósito que recibe el agua.', 422);
    if ($oid !== '' && $oid === $did) throw new ApiError('El origen y el destino deben ser diferentes.', 422);

    $pdo = db(); $pdo->beginTransaction();
    $lock = function (string $id) {
        if ($id === '') return null;
        $t = q('SELECT * FROM cisternas WHERE id_cisterna = ? FOR UPDATE', [$id])->fetch();
        if (!$t) throw new ApiError('El depósito indicado no existe.', 422);
        if ($t['estado'] === 'Inactiva') throw new ApiError("{$t['nombre']} está inactivo.", 422);
        return $t;
    };
    $o = $lock($oid); $d = $lock($did);
    $fmt = fn($n) => number_format($n, 0, '.', ',') . ' L';
    if ($o) {
        $has = tank_liters($o);
        if ($litros > floor($has)) throw new ApiError("{$o['nombre']} solo tiene " . $fmt(floor($has)) . ' disponibles.', 422);
    }
    if ($d) {
        $free = (int)$d['capacidad'] - tank_liters($d);
        if ($litros > floor($free)) throw new ApiError("En {$d['nombre']} solo caben " . $fmt(max(0, floor($free))) . ' más (capacidad ' . $fmt((int)$d['capacidad']) . ').', 422);
    }
    $id = uniqid('w'); $now = now_sql();
    q('INSERT INTO movimientos (id_movimiento, fecha, tipo, id_origen, id_destino, litros, origen_nombre, destino_nombre, notas, id_usuario) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [$id, $now, $tipo, $o ? $oid : null, $d ? $did : null, $litros, $o['nombre'] ?? null, $d['nombre'] ?? null, to_db($v['notas'] ?? '', 's'), $user['id']]);
    $lecturas = [];
    foreach ([[$o, -1], [$d, 1]] as [$t, $sign]) {
        if (!$t) continue;
        $nivel = round(max(0, min(100, (tank_liters($t) + $sign * $litros) / (int)$t['capacidad'] * 100)), 2);
        $lid = uniqid('l');
        q('INSERT INTO lecturas (id_lectura, id_cisterna, fecha, nivel, id_usuario, id_movimiento) VALUES (?,?,?,?,?,?)', [$lid, $t['id_cisterna'], $now, $nivel, $user['id'], $id]);
        $lecturas[] = row_to_json('lecturas', q('SELECT * FROM lecturas WHERE id_lectura = ?', [$lid])->fetch());
    }
    $pdo->commit();
    $mov = row_to_json('movimientos', q('SELECT * FROM movimientos WHERE id_movimiento = ?', [$id])->fetch());
    $txt = $tipo === 'Traspaso' ? "{$o['nombre']} → {$d['nombre']}" : ($tipo === 'Llegada' ? "llegó a {$d['nombre']}" : "gasto de {$o['nombre']}");
    audit($user, 'crear', 'Movimiento de agua', $id, "$tipo: " . $fmt($litros) . " · $txt");
    out(['ok' => true, 'data' => $mov, 'lecturas' => $lecturas], 201);
}

function active_directors(string $exceptId): int {
    return (int)q("SELECT COUNT(*) FROM usuarios WHERE rol = 'direccion' AND estado = 1 AND id_usuario <> ?", [$exceptId])->fetchColumn();
}

/* ==========================================================
   Restaurar respaldo / cargar datos de demostración
   ========================================================== */
function restore(array $d, array $user): void {
    if (!isset($d['usuarios']) || !is_array($d['usuarios'])) throw new ApiError('El archivo no es un respaldo válido de Gota Cero.', 422);
    $usable = array_filter($d['usuarios'], fn($u) => ($u['rol'] ?? '') === 'direccion' && ($u['activo'] ?? true) !== false
        && (!empty($u['password']) || (!empty($u['passHash']) && preg_match('/^\$2[aby]\$/', $u['passHash']))));
    if (!$usable) throw new ApiError('El respaldo no contiene un usuario de Dirección activo con contraseña utilizable.', 422);
    $pdo = db();
    $pdo->beginTransaction();
    foreach (['sesiones', 'mantenimientos', 'lecturas', 'movimientos', 'consumos', 'suministros', 'fugas', 'metas', 'actividades', 'medidores', 'cisternas', 'usuarios', 'configuracion'] as $t) q("DELETE FROM $t");
    if (!empty($d['settings']) && is_array($d['settings'])) put_settings($d['settings']);
    // Orden de inserción que respeta las llaves foráneas
    foreach (['usuarios', 'cisternas', 'lecturas', 'movimientos', 'medidores', 'consumos', 'suministros', 'fugas', 'mantenimientos', 'metas', 'actividades'] as $col) {
        foreach (($d[$col] ?? []) as $o) if (is_array($o)) raw_insert($col, $o);
    }
    $pdo->commit();
    audit($user, 'restaurar', null, null, 'Se restauró la base de datos desde un respaldo / datos de demostración');
    out(['ok' => true]);
}
