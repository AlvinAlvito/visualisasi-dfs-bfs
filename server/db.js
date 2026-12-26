import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

export const config = {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME || "skripsi_bfs_dfs",
};

/* Bila DB_PASSWORD tidak diatur (.env belum ada), coba password bawaan yang umum:
   kosong (Laragon / XAMPP) lalu "root". Bila diatur, hanya nilai itu yang dipakai. */
const kandidatPassword = process.env.DB_PASSWORD !== undefined ? [process.env.DB_PASSWORD] : ["", "root"];

async function bukaKoneksi() {
    let galat;
    for (const password of kandidatPassword) {
        try {
            const conn = await mysql.createConnection({
                host: config.host, port: config.port, user: config.user, password, multipleStatements: true,
            });
            config.password = password;
            return conn;
        } catch (e) {
            galat = e;
            if (e.code !== "ER_ACCESS_DENIED_ERROR") throw e;
        }
    }
    throw galat;
}

let pool = null;

/** Membuat database + tabel bila belum ada, lalu membuka pool koneksi. */
export async function initDb() {
    const conn = await bukaKoneksi();
    const schema = readFileSync(join(here, "schema.sql"), "utf8")
        .replaceAll("skripsi_bfs_dfs", config.database);
    await conn.query(schema);
    await conn.end();

    pool = mysql.createPool({ ...config, connectionLimit: 5, decimalNumbers: true, dateStrings: true });
    return pool;
}

export function db() {
    if (!pool) throw new Error("Database belum terhubung");
    return pool;
}
