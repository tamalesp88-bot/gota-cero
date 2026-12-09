<?php
/* ==========================================================
   Gota Cero · Pruebas automáticas de la API
   Uso (con MySQL encendido y la base instalada):
     php -S localhost:8090            (desde la carpeta del proyecto)
     php tests/api_test.php http://localhost:8090
   o contra Apache:  php tests/api_test.php http://localhost/gotacero

   ATENCIÓN: crea y borra registros de prueba. Úsese en una base de
   pruebas o con los datos de demostración, no con datos reales.
   ========================================================== */

date_default_timezone_set('America/Mexico_City');   // misma zona horaria que api/config.php
$base = rtrim($argv[1] ?? 'http://localhost:8090', '/') . '/api/index.php';
$results = [];
$fails = 0;

function call(string $method, string $r, ?array $body = null, ?string $token = null, array $params = []): array {
    global $base;
    $url = $base . '?r=' . urlencode($r) . ($params ? '&' . http_build_query($params) : '');
    $headers = "Content-Type: application/json\r\nAccept: application/json\r\n";
    if ($token) $headers .= "X-Auth-Token: $token\r\n";
    $ctx = stream_context_create(['http' => ['method' => $method, 'header' => $headers, 'ignore_errors' => true, 'timeout' => 20,
        'content' => $body !== null ? json_encode($body) : '']]);
    $t = microtime(true);
    $raw = @file_get_contents($url, false, $ctx);
    $ms = (microtime(true) - $t) * 1000;
    $status = 0;
    foreach ($http_response_header ?? [] as $h) if (preg_match('#^HTTP/\S+ (\d+)#', $h, $m)) $status = (int)$m[1];
    return ['status' => $status, 'json' => json_decode((string)$raw, true), 'ms' => $ms];
}

function check(string $cp, string $desc, bool $ok, string $detail = ''): void {
    global $results, $fails;
    if (!$ok) $fails++;
    $results[] = [$cp, $desc, $ok ? 'PASA' : 'FALLA', $detail];
    printf("%-6s %-5s %s%s\n", $cp, $ok ? 'PASA' : 'FALLA', $desc, $detail ? "  ($detail)" : '');
}

$login = fn($correo) => call('POST', 'login', ['correo' => $correo, 'password' => 'gota123'])['json']['token'] ?? null;

/* --- Disponibilidad --- */
$p = call('GET', 'ping');
check('CP-00', 'La API responde y hay conexión a MySQL', $p['status'] === 200 && ($p['json']['db'] ?? false));

/* --- CP-02 Inicio de sesión (RF-01) --- */
$bad = call('POST', 'login', ['correo' => 'matus@escuela.edu', 'password' => 'incorrecta']);
check('CP-02a', 'Login con contraseña incorrecta es rechazado', $bad['status'] === 401);
$dir = $login('matus@escuela.edu');
$mant = $login('luis@escuela.edu');
$doc = $login('ana@escuela.edu');
$alu = $login('pedro@escuela.edu');
$adm = $login('marta@escuela.edu');
check('CP-02b', 'Login correcto devuelve token para los 5 roles', $dir && $mant && $doc && $alu && $adm);
$noTok = call('GET', 'data');
check('CP-02c', 'Sin sesión no se puede consultar información', $noTok['status'] === 401);

/* --- CP-20 Catálogo de medidores de agua --- */
$hoy = date('Y-m-d');
$mdC = call('POST', 'medidores', ['codigo' => 'T-01', 'nombre' => 'Submedidor de prueba', 'tipo' => 'Consumo', 'area' => 'Baños', 'lecturaInicial' => 1000, 'estado' => 'Activo'], $adm);
$mdE = call('POST', 'medidores', ['codigo' => 'T-00', 'nombre' => 'Entrada de prueba', 'tipo' => 'Entrada', 'lecturaInicial' => 500000, 'estado' => 'Activo'], $dir);
$mdDup = call('POST', 'medidores', ['codigo' => 'T-01', 'nombre' => 'Duplicado', 'tipo' => 'Consumo', 'area' => 'Baños', 'lecturaInicial' => 0, 'estado' => 'Activo'], $adm);
$mdMant = call('POST', 'medidores', ['codigo' => 'T-02', 'nombre' => 'No permitido', 'tipo' => 'Consumo', 'area' => 'Baños', 'lecturaInicial' => 0, 'estado' => 'Activo'], $mant);
$mdC_id = $mdC['json']['data']['id'] ?? ''; $mdE_id = $mdE['json']['data']['id'] ?? '';
check('CP-20', 'Administración da de alta medidores; no se repiten códigos y Mantenimiento no puede crearlos',
    $mdC['status'] === 201 && $mdE['status'] === 201 && $mdDup['status'] === 422 && $mdMant['status'] === 403);

/* --- CP-01 Registrar consumo con lecturas del medidor (RF-05, RF-06, HU-03) --- */
$c = call('POST', 'consumos', ['fecha' => $hoy, 'area' => 'Baños', 'medidorId' => $mdC_id, 'lecturaInicial' => 1000, 'lecturaFinal' => 1450, 'litros' => 450, 'obs' => 'Prueba automática'], $mant);
check('CP-01a', 'Mantenimiento registra consumo con lectura inicial/final', $c['status'] === 201 && ($c['json']['data']['litros'] ?? 0) === 450, 'HTTP ' . $c['status']);
$cId = $c['json']['data']['id'] ?? '';
$c2 = call('POST', 'consumos', ['fecha' => $hoy, 'area' => 'Baños', 'medidorId' => $mdC_id, 'lecturaInicial' => 1450, 'lecturaFinal' => 1600, 'litros' => 999], $mant);
check('CP-01b', 'Consumo que no coincide con las lecturas es rechazado', $c2['status'] === 422, $c2['json']['error'] ?? '');
$c3 = call('POST', 'consumos', ['fecha' => $hoy, 'area' => 'Baños', 'medidorId' => $mdC_id, 'lecturaInicial' => 1200, 'lecturaFinal' => 1300, 'litros' => 100], $mant);
check('CP-01c', 'Una lectura menor que la última lectura del medidor es rechazada', $c3['status'] === 422, $c3['json']['error'] ?? '');

/* --- CP-09 Integridad: datos incompletos o inválidos --- */
$v1 = call('POST', 'consumos', ['fecha' => $hoy, 'area' => 'Baños', 'litros' => -5], $mant);
$v2 = call('POST', 'consumos', ['fecha' => date('Y-m-d', strtotime('+3 days')), 'area' => 'Baños', 'litros' => 100], $mant);
$v3 = call('POST', 'consumos', ['area' => 'Baños', 'litros' => 100], $mant);
check('CP-09', 'Se rechazan litros negativos, fechas futuras y campos faltantes', $v1['status'] === 422 && $v2['status'] === 422 && $v3['status'] === 422);

/* --- CP-03 Reportar fuga (RF-09, RF-10, HU-06) --- */
$png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
$f = call('POST', 'fugas', ['ubicacion' => 'Baños de alumnos', 'descripcion' => 'Llave goteando (prueba)', 'prioridad' => 'Media', 'foto' => $png, 'estado' => 'Resuelta'], $alu);
$fd = $f['json']['data'] ?? [];
check('CP-03', 'Alumno reporta fuga: número de reporte, fecha/hora, usuario, foto y estado "Pendiente"',
    $f['status'] === 201 && ($fd['folio'] ?? 0) > 0 && ($fd['estado'] ?? '') === 'Pendiente' && ($fd['reportadoPor'] ?? '') === 'u5'
    && preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $fd['fecha'] ?? '') && strpos($fd['foto'] ?? '', 'api/uploads/') === 0,
    'folio ' . ($fd['folio'] ?? '?'));
$fId = $fd['id'] ?? '';

/* --- CP-04 Seguimiento de fuga (RF-11, HU-07, HU-08) --- */
$x = call('PUT', 'fugas', ['estado' => 'Resuelta'], $alu, ['id' => $fId]);
check('CP-04a', 'Un alumno NO puede cambiar el estado de una fuga', $x['status'] === 403);
$a1 = call('PUT', 'fugas', ['estado' => 'En atención', 'atendida' => date('Y-m-d\TH:i')], $mant, ['id' => $fId]);
$a2 = call('PUT', 'fugas', ['estado' => 'Resuelta', 'resuelta' => date('Y-m-d\TH:i'), 'notas' => 'Se cambió el empaque'], $mant, ['id' => $fId]);
check('CP-04b', 'Mantenimiento cambia la fuga a "En atención" y luego a "Resuelta"', $a1['status'] === 200 && ($a2['json']['data']['estado'] ?? '') === 'Resuelta');

/* --- CP-13 Privacidad de reportes --- */
$dAlu = call('GET', 'data', null, $alu)['json']['data'] ?? [];
$soloPropias = array_reduce($dAlu['fugas'] ?? [], fn($ok, $x) => $ok && $x['reportadoPor'] === 'u5', true);
$sinCorreos = array_reduce($dAlu['usuarios'] ?? [], fn($ok, $u) => $ok && ($u['id'] === 'u5' || !isset($u['correo'])), true);
check('CP-13', 'Un alumno solo ve sus propias fugas y no ve correos de otros usuarios', $soloPropias && $sinCorreos);

/* --- CP-08 Permisos por rol (RNF Seguridad) --- */
$p1 = call('POST', 'consumos', ['fecha' => $hoy, 'area' => 'Baños', 'litros' => 10], $alu);
$p2 = call('GET', 'bitacora', null, $doc);
$p3 = call('POST', 'usuarios', ['nombre' => 'X', 'correo' => 'x@x.mx', 'rol' => 'direccion', 'password' => 'abcdef'], $adm);
$p4 = call('POST', 'suministros', ['fecha' => $hoy, 'medidorId' => $mdE_id, 'lecturaInicial' => 500000, 'lecturaFinal' => 501000, 'litros' => 1000], $doc);
check('CP-08', 'Cada rol solo accede a sus funciones (alumno/docente/administración bloqueados donde corresponde)',
    $p1['status'] === 403 && $p2['status'] === 403 && $p3['status'] === 403 && $p4['status'] === 403);

/* --- CP-05 Alerta de nivel bajo (RF-12): la lectura se guarda --- */
$l = call('POST', 'lecturas', ['cisternaId' => 'ci2', 'fecha' => date('Y-m-d\TH:i'), 'nivel' => 15], $mant);
check('CP-05a', 'Mantenimiento registra lectura de nivel (15 %) que dispara la alerta en el dashboard', $l['status'] === 201);
$lBad = call('POST', 'lecturas', ['cisternaId' => 'ci2', 'fecha' => date('Y-m-d\TH:i'), 'nivel' => 140], $mant);
check('CP-05b', 'Un nivel mayor a 100 % es rechazado', $lBad['status'] === 422);

/* --- Suministro por la toma municipal y su costo (RF-07, RF-08, HU-13) --- */
$s1 = call('POST', 'suministros', ['fecha' => $hoy, 'medidorId' => $mdE_id, 'lecturaInicial' => 500000, 'lecturaFinal' => 506000, 'litros' => 6000, 'costo' => 192, 'notas' => 'Prueba'], $mant);
$s2 = call('POST', 'suministros', ['fecha' => $hoy, 'medidorId' => $mdC_id, 'lecturaInicial' => 1450, 'lecturaFinal' => 1500, 'litros' => 50], $mant);
check('CP-10', 'Se registra el suministro del medidor de entrada con su costo; no se acepta en un submedidor', $s1['status'] === 201 && ($s1['json']['data']['costo'] ?? 0) == 192 && $s2['status'] === 422);

/* --- Metas (RF-18) --- */
$mt = call('POST', 'metas', ['periodo' => '2099-01', 'porcentaje' => 15, 'litrosObjetivo' => 50000], $adm);
$mtDup = call('POST', 'metas', ['periodo' => '2099-01', 'porcentaje' => 10, 'litrosObjetivo' => 52000], $adm);
check('CP-11', 'Se establece una meta de reducción y no se permite duplicar el mes', $mt['status'] === 201 && $mtDup['status'] === 409);

/* --- Mantenimiento (RF-19) --- */
$mn = call('POST', 'mantenimientos', ['fecha' => $hoy, 'actividad' => 'Cambio de empaque (prueba)', 'responsable' => 'Luis Ramírez', 'estado' => 'Completado', 'fugaId' => $fId, 'costo' => 85.5], $mant);
check('CP-12', 'Se registra una acción de mantenimiento vinculada a la fuga, con costo', $mn['status'] === 201 && ($mn['json']['data']['costo'] ?? 0) == 85.5);

/* --- Contraseñas (RNF Protección) --- */
$nu = call('POST', 'usuarios', ['nombre' => 'Usuario Prueba', 'correo' => 'prueba.api@escuela.edu', 'rol' => 'docente', 'password' => 'secreto1', 'activo' => true], $dir);
$nuId = $nu['json']['data']['id'] ?? '';
$bk = call('GET', 'backup', null, $dir)['json']['data'] ?? [];
$hash = '';
foreach ($bk['usuarios'] ?? [] as $u) if ($u['id'] === $nuId) $hash = $u['passHash'] ?? '';
check('CP-14', 'Las contraseñas se guardan como hash bcrypt, nunca en texto plano', $nu['status'] === 201 && strpos($hash, '$2y$') === 0 && strpos($hash, 'secreto1') === false);
$selfEdit = call('PUT', 'usuarios', ['rol' => 'direccion', 'nombre' => 'Ana T.'], $doc, ['id' => 'u4']);
check('CP-15', 'Un usuario puede cambiar su nombre pero NO subirse de rol', $selfEdit['status'] === 200 && ($selfEdit['json']['data']['rol'] ?? '') === 'docente');
call('PUT', 'usuarios', ['nombre' => 'Ana Torres'], $doc, ['id' => 'u4']);

/* --- CP-16 Bitácora (RF-20, RNF Auditoría) --- */
$bit = call('GET', 'bitacora', null, $dir)['json']['data'] ?? [];
$tiene = array_filter($bit, fn($b) => $b['accion'] === 'crear' && $b['entidad'] === 'Fuga' && ($b['usuario'] ?? '') === 'Pedro Díaz');
check('CP-16', 'La bitácora conserva fecha, usuario y acción (alta de la fuga por el alumno)', count($tiene) > 0);

/* --- CP-17 Rendimiento (RNF < 2 s) --- */
$t = call('GET', 'data', null, $dir);
check('CP-17', 'La carga completa de datos responde en menos de 2 segundos', $t['status'] === 200 && $t['ms'] < 2000, sprintf('%.0f ms', $t['ms']));

/* --- CP-21 Distribución de agua: traspaso, llegada y gasto entre depósitos --- */
$cx = call('POST', 'cisternas', ['nombre' => 'Cisterna de prueba', 'ubicacion' => 'Pruebas', 'tipo' => 'Cisterna', 'capacidad' => 1000], $dir)['json']['data']['id'] ?? '';
$tx = call('POST', 'cisternas', ['nombre' => 'Tinaco de prueba', 'ubicacion' => 'Pruebas', 'tipo' => 'Tinaco', 'capacidad' => 2000], $dir)['json']['data']['id'] ?? '';
call('POST', 'lecturas', ['cisternaId' => $cx, 'fecha' => date('Y-m-d\TH:i', time() - 120), 'nivel' => 50], $mant);
$mv1 = call('POST', 'movimientos', ['tipo' => 'Traspaso', 'origenId' => $cx, 'destinoId' => $tx, 'litros' => 300], $mant);
$niv = []; foreach (($mv1['json']['lecturas'] ?? []) as $lx) $niv[$lx['cisternaId']] = $lx['nivel'];
$mv2 = call('POST', 'movimientos', ['tipo' => 'Traspaso', 'origenId' => $cx, 'destinoId' => $tx, 'litros' => 300], $mant);
$mv3 = call('POST', 'movimientos', ['tipo' => 'Llegada', 'destinoId' => $tx, 'litros' => 1800], $mant);
$mv4 = call('POST', 'movimientos', ['tipo' => 'Gasto', 'origenId' => $tx, 'litros' => 100, 'notas' => 'Prueba'], $mant);
$mv5 = call('POST', 'movimientos', ['tipo' => 'Gasto', 'origenId' => $tx, 'litros' => 10], $alu);
check('CP-21', 'Traspaso cisterna → tinaco ajusta ambos niveles; no se pasa más agua de la que hay ni de la que cabe; gasto manual; el alumno no puede',
    $mv1['status'] === 201 && ($niv[$cx] ?? null) == 20 && ($niv[$tx] ?? null) == 15 && $mv2['status'] === 422 && $mv3['status'] === 422
    && $mv4['status'] === 201 && ($mv4['json']['lecturas'][0]['nivel'] ?? null) == 10 && $mv5['status'] === 403,
    'HTTP ' . $mv1['status'] . '/' . $mv2['status'] . '/' . $mv3['status'] . '/' . $mv4['status'] . '/' . $mv5['status']);

/* --- CP-22 Registro público de cuentas --- */
$correoNuevo = 'registro.' . bin2hex(random_bytes(3)) . '@escuela.edu';
$rg = call('POST', 'register', ['nombre' => 'Cuenta de Prueba', 'correo' => $correoNuevo, 'password' => 'agua123']);
$rgDup = call('POST', 'register', ['nombre' => 'Cuenta de Prueba', 'correo' => $correoNuevo, 'password' => 'agua123']);
check('CP-22', 'Cualquiera puede registrarse (entra como Alumno) y no se repiten correos',
    $rg['status'] === 201 && ($rg['json']['user']['rol'] ?? '') === 'alumno' && $rgDup['status'] === 409);
$rgId = $rg['json']['user']['id'] ?? '';
if (!empty($rg['json']['token'])) call('POST', 'logout', null, $rg['json']['token']);

/* --- Limpieza de los registros de prueba --- */
foreach ([$mv1, $mv4] as $mv) if (!empty($mv['json']['data']['id'])) call('DELETE', 'movimientos', null, $dir, ['id' => $mv['json']['data']['id']]);
foreach ([$cx, $tx] as $id) if ($id) call('DELETE', 'cisternas', null, $dir, ['id' => $id]);
if ($rgId) call('DELETE', 'usuarios', null, $dir, ['id' => $rgId]);
foreach ([['consumos', $cId], ['mantenimientos', $mn['json']['data']['id'] ?? ''], ['fugas', $fId], ['lecturas', $l['json']['data']['id'] ?? ''],
          ['suministros', $s1['json']['data']['id'] ?? ''], ['metas', $mt['json']['data']['id'] ?? ''], ['usuarios', $nuId],
          ['medidores', $mdC_id], ['medidores', $mdE_id]] as [$col, $id]) {
    if ($id) call('DELETE', $col, null, $dir, ['id' => $id]);
}
$del = call('DELETE', 'usuarios', null, $dir, ['id' => 'u1']);
check('CP-18', 'Dirección no puede eliminar su propia cuenta (siempre queda un director)', $del['status'] === 422);
foreach ([$dir, $mant, $doc, $alu, $adm] as $tk) if ($tk) call('POST', 'logout', null, $tk);
$after = call('GET', 'me', null, $dir);
check('CP-19', 'Al cerrar sesión el token deja de funcionar', $after['status'] === 401);

echo "\n" . (count($results) - $fails) . ' de ' . count($results) . " pruebas pasaron.\n";
exit($fails ? 1 : 0);
