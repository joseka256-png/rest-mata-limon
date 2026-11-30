// Reserva de cabinas: guarda la solicitud en Firestore (colección "clientes")
// y abre WhatsApp con el detalle y el anticipo.
(function () {
  const { C, listo, campos, nombreDoc, pedir, noches, hoy, fechaBonita, colones, idOcupacion, cabina } = window.ML;
  const $ = id => document.getElementById(id);
  const form = $("r-form");
  if (!form) return;

  const sel = $("r-cabina");
  sel.innerHTML = C.cabinas.map(c =>
    `<option value="${c.id}">${c.nombre} · hasta ${c.capacidad} personas${c.precioNoche ? " · " + colones(c.precioNoche) + "/noche" : ""}</option>`
  ).join("");
  const minHoy = hoy();
  $("r-entrada").min = minHoy;
  $("r-salida").min = minHoy;

  function calcular() {
    const cab = cabina(sel.value);
    const e = $("r-entrada").value, s = $("r-salida").value;
    const n = e && s && s > e ? noches(e, s).length : 0;
    const total = n * (cab.precioNoche || 0);
    const anticipo = Math.round(total * C.anticipoPct / 100);
    return { cab, e, s, n, total, anticipo };
  }

  function pintarResumen() {
    const { e, s, n, total, anticipo } = calcular();
    if (e) $("r-salida").min = e;
    const r = $("r-resumen");
    if (!n) { r.innerHTML = "Elegí las fechas para ver el resumen."; return; }
    r.innerHTML = `<b>${n} noche${n > 1 ? "s" : ""}</b> · ${fechaBonita(e)} → ${fechaBonita(s)}` +
      (total ? `<br>Total ${colones(total)} · <b>Anticipo ${C.anticipoPct}%: ${colones(anticipo)}</b>`
             : `<br>Le confirmamos el monto y el anticipo del ${C.anticipoPct}% por WhatsApp.`);
  }
  form.addEventListener("input", pintarResumen);
  pintarResumen();

  const codigo = () => "ML-" + Array.from(crypto.getRandomValues(new Uint8Array(5)))
    .map(b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

  function mensaje(d) {
    const lineas = [
      "Hola Mata Limón 👋 Quiero reservar una cabina:",
      `🏠 ${d.cabinaNombre}`,
      `📅 Entrada: ${fechaBonita(d.entrada)} · Salida: ${fechaBonita(d.salida)} (${d.noches} noche${d.noches > 1 ? "s" : ""})`,
      `👥 ${d.personas} persona${d.personas > 1 ? "s" : ""}`,
      `👤 ${d.nombre} · ${d.telefono}`
    ];
    if (d.total) lineas.push(`💰 Total ${colones(d.total)} · Anticipo ${C.anticipoPct}%: ${colones(d.anticipo)}`);
    if (d.notas) lineas.push(`📝 ${d.notas}`);
    lineas.push(`Código: ${d.codigo}`);
    return lineas.join("\n");
  }

  function error(t) { const x = $("r-error"); x.textContent = t; x.hidden = !t; }

  async function ocupadas(cabId, e, s) {
    const docs = noches(e, s).map(f => nombreDoc("ocupacion", idOcupacion(cabId, f)));
    const r = await pedir(":batchGet", { documents: docs });
    return r.filter(x => x.found).map(x => x.found.name.slice(-10));
  }

  async function guardar(d) {
    for (let intento = 0; intento < 2; intento++) {
      try {
        const { creado, ...fields } = d;
        await pedir(":commit", {
          writes: [{
            update: { name: nombreDoc("clientes", d.codigo), fields: campos(fields) },
            currentDocument: { exists: false },
            updateTransforms: [{ fieldPath: "creado", setToServerValue: "REQUEST_TIME" }]
          }]
        });
        return true;
      } catch (e) {
        if (e.status === "ALREADY_EXISTS" || e.status === "FAILED_PRECONDITION") { d.codigo = codigo(); continue; }
        throw e;
      }
    }
    return false;
  }

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    error("");
    const { cab, e, s, n, total, anticipo } = calcular();
    const nombre = $("r-nombre").value.trim();
    const telefono = $("r-tel").value.trim();
    const personas = Number($("r-personas").value) || 1;
    const notas = $("r-notas").value.trim().slice(0, 300);

    if (nombre.length < 2) return error("Escribí tu nombre.");
    if (telefono.replace(/\D/g, "").length < 8) return error("Escribí un teléfono válido (8 dígitos).");
    if (!e || !s) return error("Elegí la fecha de entrada y de salida.");
    if (e < minHoy) return error("La fecha de entrada no puede ser en el pasado.");
    if (s <= e) return error("La salida tiene que ser después de la entrada.");
    if (n > C.maxNoches) return error(`El máximo es de ${C.maxNoches} noches por reserva.`);
    if (personas > cab.capacidad) return error(`${cab.nombre} es para máximo ${cab.capacidad} personas.`);

    const btn = $("r-enviar");
    btn.disabled = true; btn.textContent = "Revisando disponibilidad…";

    const d = {
      codigo: codigo(), nombre: nombre.slice(0, 79), telefono: telefono.slice(0, 19),
      cabina: cab.id, cabinaNombre: cab.nombre, entrada: e, salida: s, noches: n,
      personas, notas, total, anticipo, estado: "pendiente", pagoAnticipo: false, origen: "web"
    };

    let guardado = false;
    if (listo()) {
      try {
        const choque = await ocupadas(cab.id, e, s);
        if (choque.length) {
          btn.disabled = false; btn.textContent = "Reservar por WhatsApp";
          return error(`${cab.nombre} ya está reservada el ${choque.map(fechaBonita).join(", ")}. Probá otras fechas u otra cabina.`);
        }
        btn.textContent = "Guardando…";
        guardado = await guardar(d);
      } catch (err) {
        console.warn("No se pudo guardar la reserva:", err);
      }
    }

    const wa = C.whatsappReservas
      ? `https://wa.me/${C.whatsappReservas}?text=${encodeURIComponent(mensaje(d))}`
      : "tel:+50626344464";
    $("r-ok-codigo").textContent = d.codigo;
    $("r-ok-wa").href = wa;
    $("r-ok-wa").textContent = C.whatsappReservas ? "Enviar por WhatsApp" : "Llamar 2634-4464";
    $("r-ok-pago").innerHTML = d.anticipo && C.sinpe.numero
      ? `Para confirmar, hacé el SINPE Móvil del <b>${C.anticipoPct}% (${colones(d.anticipo)})</b> al <b>${C.sinpe.numero}</b>${C.sinpe.nombre ? " (" + C.sinpe.nombre + ")" : ""} y mandá el comprobante por WhatsApp con tu código.`
      : `Te respondemos por WhatsApp con la disponibilidad y los datos para el anticipo del ${C.anticipoPct}%.`;
    $("r-ok-nota").hidden = guardado || !listo();
    form.hidden = true;
    $("r-ok").hidden = false;
    $("r-ok").scrollIntoView({ behavior: "smooth", block: "center" });
    btn.disabled = false; btn.textContent = "Reservar por WhatsApp";
  });

  $("r-otra").addEventListener("click", () => {
    form.reset(); pintarResumen(); form.hidden = false; $("r-ok").hidden = true;
  });
})();
