import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

export const config = {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "root",
    database: process.env.DB_NAME || "skripsi_bfs_dfs",
};

let pool = null;

/** Membuat database + tabel bila belum ada, lalu membuka pool koneksi. */
export async function initDb() {
    const conn = await mysql.createConnection({
        host: config.host, port: config.port, user: config.user, password: config.password,
        multipleStatements: true,
    });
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
