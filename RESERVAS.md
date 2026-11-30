# Reservas de cabinas · Mata Limón

El cliente reserva desde la página (sección **Cabinas → Reservá tu cabina**). La solicitud se guarda en Firestore y se envía por WhatsApp. La administración confirma el anticipo del 50% en `admin.html`, y esas fechas quedan bloqueadas en el calendario.

## Flujo

```mermaid
flowchart TD
  A[Cliente llena el formulario<br>cabina, fechas, personas] --> B{¿Fechas libres?<br>colección ocupacion}
  B -- No --> X[Aviso: elegir otras fechas<br>u otra cabina]
  B -- Sí --> C[Se crea la solicitud en clientes<br>estado: pendiente · código ML-XXXXX]
  C --> D[Botón Enviar por WhatsApp<br>detalle + anticipo 50% + SINPE]
  D --> E[Cliente paga el 50% por SINPE<br>y manda el comprobante]
  E --> F[Admin en admin.html:<br>Referencia SINPE + Confirmar anticipo 50%]
  F --> G{¿Otra reserva confirmada<br>en esas noches?}
  G -- Sí --> Y[Choque de fechas:<br>no se confirma]
  G -- No --> H[estado: confirmada<br>noches bloqueadas en ocupacion]
  H --> I[WhatsApp de confirmación al cliente<br>Google Calendar / .ics]
  I --> J[Al llegar: Saldo pagado<br>estado: pagada]
  H -. Cancelar .-> K[estado: cancelada<br>noches liberadas]
```

## Estados

| Estado | Significa | Color en el calendario |
|---|---|---|
| `pendiente` | Solicitud recibida, sin anticipo | Naranja |
| `confirmada` | Anticipo del 50% recibido, fechas bloqueadas | Azul |
| `pagada` | Saldo pagado | Verde |
| `cancelada` | No aparece en el calendario; noches liberadas | — |

Una solicitud **pendiente no bloquea** las fechas: las noches se bloquean solo al confirmar el anticipo. Si dos personas piden las mismas noches, se confirma a quien pague primero y la otra solicitud muestra un choque de fechas.

## Datos en Firestore

- `clientes/{código}`: nombre, teléfono, cabina, entrada, salida, noches, personas, notas, total, anticipo, estado, pagoAnticipo, refPago, fechaPago, confirmadoPor, creado.
- `ocupacion/{cabina}_{fecha}`: una entrada por noche confirmada (sin datos personales). Es lo que usa la página pública para revisar disponibilidad.

## Puesta en marcha (una sola vez)

1. **Proyecto Firebase**: crearlo con la cuenta del negocio. Activar **Firestore** (modo producción) y **Authentication → Correo/Contraseña**.
2. **Usuario del panel**: en Authentication → Usuarios, agregar el correo y la contraseña de la administración.
3. **Reglas**: copiar `firestore.rules` en Firestore → Reglas, cambiar `CAMBIAR@correo.com` por el correo del paso 2 y publicar.
4. **config.js**: llenar `apiKey` y `projectId` (Configuración del proyecto → Tus apps → Web), `whatsappReservas`, `sinpe` y las `cabinas` con su precio por noche.
5. Subir los cambios. Entrar a `.../admin.html` con el usuario del paso 2.

## Calendario sincronizado

- `admin.html` lee Firestore cada 30 s, y también al volver a la pestaña. Todos los que tengan el panel abierto ven lo mismo.
- **Google Calendar**: botón en cada reserva confirmada.
- **.ics**: descarga todas las reservas confirmadas para importarlas en Google Calendar, Outlook o el iPhone.

## Archivos

| Archivo | Para qué |
|---|---|
| `config.js` | Único archivo a editar: Firebase, WhatsApp, SINPE, cabinas y precios |
| `fs.js` | Conexión a Firestore y Auth por REST (sin librerías) |
| `reservas.js` | Formulario público de reserva |
| `admin.html` | Panel: calendario, anticipos, cancelaciones |
| `firestore.rules` | Seguridad: el público solo crea solicitudes y solo el panel confirma |
