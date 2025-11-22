function welcomeAlert() {
  alert("Bienvenido al Sistema de Transporte de la Ciudad Sorpresa");
}

async function cargarRutas() {
  const res = await fetch("/api/rutas");
  const rutas = await res.json();
  const cont = document.getElementById("lista-rutas");
  cont.innerHTML = "";

  rutas.forEach(r => {
    cont.innerHTML += `
      <div class="card">
        <img src="${r.imagen || '/assets/bus1.jpg'}" alt="bus">
        <h3>Ruta ${r.id}: ${r.origen} → ${r.destino}</h3>
        <p>${r.descripcion}</p>
        <p><strong>Precio:</strong> $${r.precio} • <strong>Asientos:</strong> ${r.disponibles}</p>
        <p><small>ID: ${r.id}</small></p>
      </div>
    `;
  });
}

async function mostrarVehiculos() {
  const res = await fetch("/api/rutas");
  const rutas = await res.json();
  const cont = document.getElementById("vehiculos");
  cont.innerHTML = "";

  rutas.forEach(r => {
    cont.innerHTML += `
      <div class="card">
        <h3>Vehículo Ruta ${r.id}</h3>
        <p><strong>Recorrido:</strong> ${r.origen} → ${r.destino}</p>
        <p><strong>Asientos libres:</strong> ${r.disponibles}</p>
        <p><strong>Estado:</strong> ${r.disponibles>0 ? 'Operando' : 'Completo'}</p>
      </div>
    `;
  });
}

async function buscarRutas() {
  const origen = document.getElementById("origen").value.toLowerCase();
  const destino = document.getElementById("destino").value.toLowerCase();
  const res = await fetch("/api/rutas");
  const rutas = await res.json();
  const cont = document.getElementById("lista-rutas");
  cont.innerHTML = "";

  const filtradas = rutas.filter(r =>
    r.origen.toLowerCase().includes(origen) &&
    r.destino.toLowerCase().includes(destino)
  );

  (filtradas.length ? filtradas : rutas).forEach(r => {
    cont.innerHTML += `
      <div class="card">
        <img src="${r.imagen || '/assets/bus1.jpg'}" alt="bus">
        <h3>Ruta ${r.id}: ${r.origen} → ${r.destino}</h3>
        <p>${r.descripcion}</p>
        <p><strong>Precio:</strong> $${r.precio} • <strong>Asientos:</strong> ${r.disponibles}</p>
      </div>
    `;
  });
}

async function reservar(e) {
  e.preventDefault();
  const rutaID = document.getElementById("rutaID").value;
  const nombre = document.getElementById("nombre").value;
  const telefono = document.getElementById("telefono").value;

  const res = await fetch("/api/reservar", {
    method: "POST",
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({ rutaID: parseInt(rutaID), nombre, telefono })
  });
  const data = await res.json();
  alert(data.mensaje || data.error);
  cargarRutas();
  mostrarVehiculos();
  document.getElementById("formReserva").reset();
}

async function verReservas() {
  const res = await fetch("/api/reservas");
  const datos = await res.json();
  const cont = document.getElementById("admin");
  if (!datos.length) return cont.innerHTML = "<p>No hay reservas.</p>";
  cont.innerHTML = datos.map(d => `
    <div style="margin-bottom:8px;">
      <strong>${d.nombre}</strong> • Ruta ${d.ruta_id} (${d.origen}→${d.destino}) • ${d.telefono} • ${d.fecha}
    </div>
  `).join("");
}

async function resetDisponibles() {
  if(!confirm("Resetear disponibilidad a 10 en todas las rutas?")) return;
  const res = await fetch("/api/admin/reset", { method: "POST" });
  const r = await res.json();
  alert(r.mensaje || r.error);
  cargarRutas();
  mostrarVehiculos();
}
