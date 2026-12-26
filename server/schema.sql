-- Skema database hasil pengujian BFS & DFS
-- (dijalankan otomatis oleh server/db.js; file ini untuk dokumentasi / impor manual)

CREATE DATABASE IF NOT EXISTS skripsi_bfs_dfs CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE skripsi_bfs_dfs;

-- Satu baris = satu kali pencarian rute (mode animasi / satu kali eksekusi)
CREATE TABLE IF NOT EXISTS percobaan (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    algoritma           ENUM('bfs','dfs') NOT NULL,
    sumber_graf         ENUM('dataset','osm') NOT NULL DEFAULT 'dataset',
    simpul_awal         VARCHAR(20) NOT NULL,
    simpul_tujuan       VARCHAR(20) NOT NULL,
    jumlah_simpul       INT NOT NULL,
    jumlah_sisi         INT NOT NULL,
    ditemukan           TINYINT(1) NOT NULL,
    simpul_dieksplorasi INT NOT NULL,
    simpul_visited      INT NOT NULL,
    iterasi             INT NOT NULL,
    backtrack           INT NOT NULL,
    frontier_maks       INT NOT NULL,
    entri_maks          INT NOT NULL,
    memori_est_byte     INT NOT NULL,
    jumlah_hop          INT NULL,
    simpul_jalur        INT NULL,
    panjang_jalur_m     DECIMAL(12,2) NULL,
    panjang_optimal_m   DECIMAL(12,2) NULL,
    rasio_optimal       DECIMAL(10,2) NULL,
    waktu_ms            DECIMAL(14,6) NULL,
    jalur               JSON NULL,
    valid_acuan         TINYINT(1) NULL COMMENT '1 = identik dengan implementasi acuan BAB IV',
    perangkat           VARCHAR(255) NULL,
    catatan             VARCHAR(255) NULL,
    dibuat_pada         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_algo (algoritma),
    INDEX idx_pasangan (simpul_awal, simpul_tujuan)
) ENGINE=InnoDB;

-- Satu baris = satu sesi uji waktu (mis. 30 percobaan x 1000 eksekusi, tanpa animasi)
CREATE TABLE IF NOT EXISTS benchmark (
    id                      INT AUTO_INCREMENT PRIMARY KEY,
    algoritma               ENUM('bfs','dfs') NOT NULL,
    sumber_graf             ENUM('dataset','osm') NOT NULL DEFAULT 'dataset',
    simpul_awal             VARCHAR(20) NOT NULL,
    simpul_tujuan           VARCHAR(20) NOT NULL,
    jumlah_percobaan        INT NOT NULL,
    eksekusi_per_percobaan  INT NOT NULL,
    pemanasan               INT NOT NULL,
    rata2_ms                DECIMAL(14,6) NOT NULL,
    median_ms               DECIMAL(14,6) NOT NULL,
    sd_ms                   DECIMAL(14,6) NOT NULL,
    min_ms                  DECIMAL(14,6) NOT NULL,
    max_ms                  DECIMAL(14,6) NOT NULL,
    data_ms                 JSON NOT NULL,
    perangkat               VARCHAR(255) NULL,
    dibuat_pada             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_algo (algoritma)
) ENGINE=InnoDB;
