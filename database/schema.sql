-- ==========================================================
--  Gota Cero · Monitoreo inteligente del agua escolar
--  Base de datos para el Monitoreo del Consumo de Agua Escolar
--  Motor: MySQL / MariaDB (XAMPP) · Juego de caracteres utf8mb4
--
--  Se puede importar desde phpMyAdmin (pestaña "Importar") o
--  ejecutando  http://localhost/gotacero/api/install.php
-- ==========================================================

CREATE DATABASE IF NOT EXISTS gotacero CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gotacero;

-- ---------- Usuarios y sesiones ----------
CREATE TABLE IF NOT EXISTS usuarios (
  id_usuario   VARCHAR(40)  NOT NULL,
  nombre       VARCHAR(80)  NOT NULL,
  correo       VARCHAR(120) NOT NULL,
  contrasena   VARCHAR(255) NOT NULL COMMENT 'Hash bcrypt (password_hash); nunca texto plano',
  rol          ENUM('direccion','administracion','mantenimiento','docente','alumno') NOT NULL,
  estado       TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '1 = activo, 0 = inactivo',
  creado       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario),
  UNIQUE KEY uq_usuarios_correo (correo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash   CHAR(64)    NOT NULL COMMENT 'SHA-256 del token; el token real solo lo tiene el navegador',
  id_usuario   VARCHAR(40) NOT NULL,
  expira       DATETIME    NOT NULL,
  creado       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY ix_sesiones_usuario (id_usuario),
  CONSTRAINT fk_sesiones_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Depósitos (cisternas y tinacos) y lecturas de nivel ----------
CREATE TABLE IF NOT EXISTS cisternas (
  id_cisterna  VARCHAR(40) NOT NULL,
  nombre       VARCHAR(60) NOT NULL,
  ubicacion    VARCHAR(60) NOT NULL,
  tipo         ENUM('Cisterna','Tinaco') NOT NULL DEFAULT 'Cisterna',
  capacidad    INT UNSIGNED NOT NULL COMMENT 'Litros',
  estado       VARCHAR(20) NOT NULL DEFAULT 'Activa',
  PRIMARY KEY (id_cisterna)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lecturas (
  id_lectura   VARCHAR(40) NOT NULL,
  id_cisterna  VARCHAR(40) NOT NULL,
  fecha        DATETIME    NOT NULL,
  nivel        DECIMAL(5,2) NOT NULL COMMENT 'Porcentaje 0-100 (con decimales)',
  id_usuario   VARCHAR(40) NULL,
  id_movimiento VARCHAR(40) NULL COMMENT 'Movimiento de agua que generó la lectura (si aplica)',
  PRIMARY KEY (id_lectura),
  KEY ix_lecturas_cisterna_fecha (id_cisterna, fecha),
  CONSTRAINT fk_lecturas_cisterna FOREIGN KEY (id_cisterna) REFERENCES cisternas (id_cisterna) ON DELETE CASCADE,
  CONSTRAINT fk_lecturas_usuario  FOREIGN KEY (id_usuario)  REFERENCES usuarios (id_usuario)  ON DELETE SET NULL,
  CONSTRAINT ck_lecturas_nivel CHECK (nivel BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Movimientos de agua entre depósitos ----------
--  Traspaso: de un depósito a otro (p. ej. cisterna → tinaco)
--  Llegada:  agua que llega de fuera a un depósito (pipa, toma municipal)
--  Gasto:    agua que se usó de un depósito (captura manual)
CREATE TABLE IF NOT EXISTS movimientos (
  id_movimiento VARCHAR(40)  NOT NULL,
  fecha         DATETIME     NOT NULL,
  tipo          ENUM('Traspaso','Llegada','Gasto') NOT NULL,
  id_origen     VARCHAR(40)  NULL COMMENT 'Depósito que entrega (Traspaso, Gasto)',
  id_destino    VARCHAR(40)  NULL COMMENT 'Depósito que recibe (Traspaso, Llegada)',
  litros        INT UNSIGNED NOT NULL,
  origen_nombre  VARCHAR(60) NULL COMMENT 'Se guarda el nombre por si el depósito se elimina',
  destino_nombre VARCHAR(60) NULL,
  notas         VARCHAR(300) NULL,
  id_usuario    VARCHAR(40)  NULL,
  PRIMARY KEY (id_movimiento),
  KEY ix_movimientos_fecha (fecha),
  CONSTRAINT fk_mov_origen  FOREIGN KEY (id_origen)  REFERENCES cisternas (id_cisterna) ON DELETE SET NULL,
  CONSTRAINT fk_mov_destino FOREIGN KEY (id_destino) REFERENCES cisternas (id_cisterna) ON DELETE SET NULL,
  CONSTRAINT fk_mov_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE SET NULL,
  CONSTRAINT ck_mov_litros CHECK (litros > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Medidores de agua: toma municipal (entrada) y submedidores por área ----------
CREATE TABLE IF NOT EXISTS medidores (
  id_medidor      VARCHAR(40)  NOT NULL,
  codigo          VARCHAR(20)  NOT NULL COMMENT 'Ej. M-00, M-01',
  nombre          VARCHAR(80)  NOT NULL,
  tipo            ENUM('Consumo','Entrada') NOT NULL DEFAULT 'Consumo' COMMENT 'Entrada = toma municipal',
  area            VARCHAR(80)  NULL COMMENT 'Área que mide (submedidores)',
  ubicacion       VARCHAR(120) NULL,
  lectura_inicial BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Lectura al instalar (L)',
  estado          ENUM('Activo','Inactivo','Dañado') NOT NULL DEFAULT 'Activo',
  notas           TEXT         NULL,
  PRIMARY KEY (id_medidor),
  UNIQUE KEY uq_medidores_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Consumo de agua ----------
CREATE TABLE IF NOT EXISTS consumos (
  id_consumo      VARCHAR(40) NOT NULL,
  fecha           DATE        NOT NULL,
  periodo         CHAR(7)     NOT NULL COMMENT 'AAAA-MM, para reportes mensuales',
  area            VARCHAR(80) NOT NULL,
  id_medidor      VARCHAR(40) NULL COMMENT 'Submedidor de la lectura (opcional)',
  lectura_inicial BIGINT UNSIGNED NULL,
  lectura_final   BIGINT UNSIGNED NULL,
  litros          INT UNSIGNED NOT NULL COMMENT 'Consumo calculado (final - inicial) o capturado',
  observaciones   TEXT        NULL,
  id_usuario      VARCHAR(40) NULL,
  creado          DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_consumo),
  KEY ix_consumos_fecha (fecha),
  KEY ix_consumos_periodo (periodo),
  KEY ix_consumos_medidor (id_medidor),
  CONSTRAINT fk_consumos_medidor FOREIGN KEY (id_medidor) REFERENCES medidores (id_medidor) ON DELETE SET NULL,
  CONSTRAINT fk_consumos_usuario  FOREIGN KEY (id_usuario)  REFERENCES usuarios (id_usuario)  ON DELETE SET NULL,
  CONSTRAINT ck_consumos_litros CHECK (litros > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Suministro recibido por la toma municipal (lecturas del medidor de entrada) ----------
CREATE TABLE IF NOT EXISTS suministros (
  id_suministro   VARCHAR(40)   NOT NULL,
  fecha           DATE          NOT NULL,
  id_medidor      VARCHAR(40)   NULL,
  lectura_inicial BIGINT UNSIGNED NULL,
  lectura_final   BIGINT UNSIGNED NULL,
  litros          INT UNSIGNED  NOT NULL,
  costo           DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Importe del recibo o estimado con la tarifa',
  notas           TEXT          NULL,
  id_usuario      VARCHAR(40)   NULL,
  PRIMARY KEY (id_suministro),
  KEY ix_suministros_fecha (fecha),
  CONSTRAINT fk_sum_medidor FOREIGN KEY (id_medidor) REFERENCES medidores (id_medidor) ON DELETE SET NULL,
  CONSTRAINT fk_sum_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE SET NULL,
  CONSTRAINT ck_sum_litros CHECK (litros > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Fugas ----------
CREATE TABLE IF NOT EXISTS fugas (
  id_fuga          VARCHAR(40)  NOT NULL,
  folio            INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Número de reporte (F-0001)',
  ubicacion        VARCHAR(80)  NOT NULL,
  descripcion      VARCHAR(500) NOT NULL,
  fotografia       VARCHAR(255) NULL COMMENT 'Ruta del archivo en api/uploads',
  fecha_reporte    DATETIME     NOT NULL,
  prioridad        ENUM('Baja','Media','Alta') NOT NULL DEFAULT 'Media',
  estado           ENUM('Pendiente','En atención','Resuelta') NOT NULL DEFAULT 'Pendiente',
  id_usuario       VARCHAR(40)  NULL COMMENT 'Quién reportó',
  fecha_atencion   DATETIME     NULL,
  fecha_resolucion DATETIME     NULL,
  notas            TEXT         NULL,
  PRIMARY KEY (id_fuga),
  UNIQUE KEY uq_fugas_folio (folio),
  KEY ix_fugas_estado (estado),
  CONSTRAINT fk_fugas_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Mantenimiento ----------
CREATE TABLE IF NOT EXISTS mantenimientos (
  id_mantenimiento VARCHAR(40)  NOT NULL,
  id_fuga          VARCHAR(40)  NULL,
  fecha            DATE         NOT NULL,
  actividad        VARCHAR(120) NOT NULL,
  responsable      VARCHAR(80)  NOT NULL,
  estado           ENUM('Pendiente','En proceso','Completado') NOT NULL DEFAULT 'Pendiente',
  observaciones    TEXT         NULL,
  costo            DECIMAL(12,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (id_mantenimiento),
  CONSTRAINT fk_mant_fuga FOREIGN KEY (id_fuga) REFERENCES fugas (id_fuga) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Metas de reducción ----------
CREATE TABLE IF NOT EXISTS metas (
  id_meta              VARCHAR(40)  NOT NULL,
  periodo              CHAR(7)      NOT NULL COMMENT 'AAAA-MM',
  porcentaje_reduccion DECIMAL(5,2) NOT NULL DEFAULT 0,
  consumo_objetivo     INT UNSIGNED NOT NULL COMMENT 'Litros en el mes',
  notas                TEXT         NULL,
  PRIMARY KEY (id_meta),
  UNIQUE KEY uq_metas_periodo (periodo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Actividades (feed del dashboard) ----------
CREATE TABLE IF NOT EXISTS actividades (
  id_actividad VARCHAR(40)  NOT NULL,
  fecha        DATETIME     NOT NULL,
  texto        VARCHAR(300) NOT NULL,
  tipo         VARCHAR(20)  NOT NULL DEFAULT 'sistema',
  id_usuario   VARCHAR(40)  NULL,
  PRIMARY KEY (id_actividad),
  KEY ix_actividades_fecha (fecha),
  CONSTRAINT fk_act_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Bitácora de auditoría (RF-20): fecha, usuario y acción ----------
CREATE TABLE IF NOT EXISTS bitacora (
  id_bitacora    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  fecha          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_usuario     VARCHAR(40)  NULL,
  usuario_nombre VARCHAR(80)  NULL COMMENT 'Se guarda el nombre por si el usuario se elimina después',
  accion         VARCHAR(20)  NOT NULL COMMENT 'crear, modificar, eliminar, login, ...',
  entidad        VARCHAR(40)  NULL,
  id_registro    VARCHAR(40)  NULL,
  detalle        TEXT         NULL,
  ip             VARCHAR(45)  NULL,
  PRIMARY KEY (id_bitacora),
  KEY ix_bitacora_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Configuración general (clave / valor JSON) ----------
CREATE TABLE IF NOT EXISTS configuracion (
  clave VARCHAR(40) NOT NULL,
  valor TEXT        NOT NULL,
  PRIMARY KEY (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Los usuarios iniciales (con contraseña en hash) los crea api/install.php.
