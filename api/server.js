import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { createClient } from "@supabase/supabase-js";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Config Supabase (lee desde variables de entorno)
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Faltan SUPABASE_URL o SUPABASE_KEY en las variables de entorno.");
}

// Cliente supabase (server-side)
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  // opcional: config de tiempo de espera etc.
});

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Servir archivos estáticos desde /public (cuando se usa local)
app.use(express.static(path.join(__dirname, "../public")));

// ========== RUTAS API ==========

// Obtener todas las rutas
app.get("/api/rutas", async (req, res) => {
  const { data, error } = await supabase.from("rutass").select("*").order("id", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Obtener una ruta por id
app.get("/api/rutas/:id", async (req, res) => {
  const id = req.params.id;
  const { data, error } = await supabase.from("rutass").select("*").eq("id", id).limit(1).single();
  if (error) {
    if (error.code === "PGRST116") return res.status(404).json({ error: "Ruta no encontrada" });
    return res.status(500).json({ error: error.message });
  }
  res.json(data);
});

// Reservar asiento
app.post("/api/reservar", async (req, res) => {
  try {
    const { rutaID, nombre, telefono } = req.body;
    if (!rutaID || !nombre || !telefono) return res.status(400).json({ error: "Datos incompletos" });

    // Leer la ruta
    const { data: ruta, error: errRuta } = await supabase.from("rutass").select("*").eq("id", rutaID).limit(1).single();
    if (errRuta || !ruta) return res.status(404).json({ error: "Ruta no existe" });

    if (ruta.disponibles <= 0) return res.status(400).json({ error: "No quedan asientos disponibles" });

    // Insertar reserva
    const { error: errInsert } = await supabase.from("reservas").insert([
      { ruta_id: rutaID, nombre, telefono }
    ]);

    if (errInsert) return res.status(500).json({ error: errInsert.message });

    // Actualizar disponibles (resta 1)
    const { error: errUpd } = await supabase.from("rutass")
      .update({ disponibles: ruta.disponibles - 1 })
      .eq("id", rutaID);

    if (errUpd) {
      // intentar borrar la reserva si la actualización falla sería ideal
      return res.status(500).json({ error: errUpd.message });
    }

    res.json({ ok: true, mensaje: "Reserva realizada con éxito" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error en el servidor" });
  }
});

// Obtener reservas (admin) - ACTUALIZADO para rutass
app.get("/api/reservas", async (req, res) => {
  try {
    // Primero obtenemos todas las reservas
    const { data: reservas, error: errorReservas } = await supabase
      .from("reservas")
      .select("*")
      .order("fecha", { ascending: false });

    if (errorReservas) return res.status(500).json({ error: errorReservas.message });

    // Obtenemos los IDs de rutas únicos
    const rutaIds = [...new Set(reservas.map(r => r.ruta_id))];
    
    // Obtenemos las rutas correspondientes
    const { data: rutas, error: errorRutas } = await supabase
      .from("rutass")
      .select("id, origen, destino")
      .in("id", rutaIds);

    if (errorRutas) return res.status(500).json({ error: errorRutas.message });

    // Creamos un mapa de rutas para fácil acceso
    const rutasMap = {};
    rutas.forEach(ruta => {
      rutasMap[ruta.id] = ruta;
    });

    // Combinamos reservas con información de rutas
    const reservasConRutas = reservas.map(reserva => ({
      ...reserva,
      origen: rutasMap[reserva.ruta_id]?.origen || 'Desconocido',
      destino: rutasMap[reserva.ruta_id]?.destino || 'Desconocido'
    }));

    res.json(reservasConRutas);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error en el servidor" });
  }
});

// Resetear asientos
app.post("/api/admin/reset", async (req, res) => {
  const { error } = await supabase.from("rutass").update({ disponibles: 10 }).neq("id", -1); // updates all rows
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true, mensaje: "Disponibilidades reseteadas a 10" });
});

// Servir index (para local)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

// Exportar app (vercel) o arrancar local si se ejecuta directamente
export default app;