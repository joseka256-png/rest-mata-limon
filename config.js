// ============================================================
//  Configuración de Mata Limón — único archivo a editar
// ============================================================
window.ML_CONFIG = {
  // Firebase (Consola → Configuración del proyecto → Tus apps → Web).
  // La apiKey de Firebase web es pública; la seguridad la dan las reglas (firestore.rules).
  firebase: {
    apiKey: "",
    projectId: ""
  },

  // WhatsApp del negocio para reservas, con código de país. Ej: "50688887777"
  whatsappReservas: "50686901930",

  // Datos para el anticipo por SINPE Móvil
  sinpe: { numero: "", nombre: "" },

  // Porcentaje de anticipo que confirma la reserva
  anticipoPct: 50,

  // Cabinas. precioNoche en colones; si queda en 0 el total se confirma por WhatsApp.
  cabinas: [
    { id: "cabina-1", nombre: "Cabina 1", capacidad: 4, precioNoche: 0 },
    { id: "cabina-2", nombre: "Cabina 2", capacidad: 4, precioNoche: 0 },
    { id: "cabina-3", nombre: "Cabina 3", capacidad: 6, precioNoche: 0 }
  ],

  // Máximo de noches por reserva
  maxNoches: 30
};
