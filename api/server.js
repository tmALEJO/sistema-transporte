import express from "express";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import cors from "cors";
import path from "path";
import bodyParser from "body-parser";
import { fileURLToPath } from "url";

// Necesario para __dirname en ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let db;

// Inicializar BD antes de usarla (Vercel ejecuta frío)
async function initDB() {
  if (db) return db;

  db = await open({
    filename: path.join(__dirname, "../db.sqlite"),
    driver: sqlite3.Database
  });

  // Crear tablas
  await db.exec(`
  CREATE TABLE IF NOT EXISTS rutas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    origen TEXT,
    destino TEXT,
    descripcion TEXT,
    precio INTEGER,
    disponibles INTEGER,
    imagen TEXT
  );

  CREATE TABLE IF NOT EXISTS reservas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ruta_id INTEGER,
    nombre TEXT,
    telefono TEXT,
    fecha TEXT,
    FOREIGN KEY (ruta_id) REFERENCES rutas(id)
  );
  `);

  // Semilla si está vacío
  const c = await db.get("SELECT COUNT(*) AS t FROM rutas");
  if (c.t === 0) {
    await db.run(
      "INSERT INTO rutas (origen,destino,descripcion,precio,disponibles,imagen) VALUES (?,?,?,?,?,?)",
      "Centro", "Aeropuerto",
      "Servicio directo al aeropuerto. Parada única.",
      7000, 10, "/assets/bus1.jpg"
    );
    await db.run(
      "INSERT INTO rutas (origen,destino,descripcion,precio,disponibles,imagen) VALUES (?,?,?,?,?,?)",
      "Terminal", "Centro",
      "Ruta desde la terminal principal hacia el centro.",
      5000, 10, "/assets/bus2.jpg"
    );
    await db.run(
      "INSERT INTO rutas (origen,destino,descripcion,precio,disponibles,imagen) VALUES (?,?,?,?,?,?)",
      "Centro", "Universidad",
      "Frecuencia alta en horas pico.",
      3000, 10, "/assets/bus1.jpg"
    );
    await db.run(
      "INSERT INTO rutas (origen,destino,descripcion,precio,disponibles,imagen) VALUES (?,?,?,?,?,?)",
      "Hospital", "Centro",
      "Ruta para personal y visitas al hospital.",
      4000, 10, "/assets/bus2.jpg"
    );
  }

  return db;
}

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ================================
// API RUTAS
// ================================

// Obtener todas las rutas
app.get("/api/rutas", async (req, res) => {
  const db = await initDB();
  const rutas = await db.all("SELECT * FROM rutas");
  res.json(rutas);
});

// Obtener una sola ruta
app.get("/api/rutas/:id", async (req, res) => {
  const db = await initDB();
  const ruta = await db.get("SELECT * FROM rutas WHERE id = ?", req.params.id);

  if (!ruta) return res.status(404).json({ error: "Ruta no encontrada" });
  res.json(ruta);
});

// ================================
// RESERVAS
// ================================

app.post("/api/reservar", async (req, res) => {
  try {
    const { rutaID, nombre, telefono } = req.body;
    const db = await initDB();

    if (!rutaID || !nombre || !telefono)
      return res.status(400).json({ error: "Datos incompletos" });

    const ruta = await db.get("SELECT * FROM rutas WHERE id = ?", rutaID);
    if (!ruta) return res.status(404).json({ error: "Ruta no existe" });

    if (ruta.disponibles <= 0)
      return res.status(400).json({ error: "No quedan asientos disponibles" });

    await db.run("BEGIN");
    await db.run(
      "INSERT INTO reservas (ruta_id,nombre,telefono,fecha) VALUES (?,?,?,datetime('now'))",
      rutaID, nombre, telefono
    );
    await db.run(
      "UPDATE rutas SET disponibles = disponibles - 1 WHERE id = ?",
      rutaID
    );
    await db.run("COMMIT");

    res.json({ ok: true, mensaje: "Reserva realizada con éxito" });

  } catch (err) {
    const db = await initDB();
    await db.run("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Error en el servidor" });
  }
});

// Obtener reservas
app.get("/api/reservas", async (req, res) => {
  const db = await initDB();
  const rows = await db.all(`
    SELECT r.id, r.ruta_id, r.nombre, r.telefono, r.fecha,
           ru.origen, ru.destino
    FROM reservas r
    JOIN rutas ru ON ru.id = r.ruta_id
    ORDER BY r.fecha DESC
  `);
  res.json(rows);
});

// Reset asientos
app.post("/api/admin/reset", async (req, res) => {
  const db = await initDB();
  await db.run("UPDATE rutas SET disponibles = 10");
  res.json({ ok: true, mensaje: "Disponibilidades reseteadas a 10" });
});

// ================================
// EXPORTAR PARA VERCEL (IMPORTANTE)
// ================================
export default app;
