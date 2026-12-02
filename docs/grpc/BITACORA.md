# gRPC: operación Reservar

Rama: `grpc` · Producto de prueba: `MARQUEZ-USB` (25 unidades)

## Cómo levantarlo

```bash
cd inventario && npm run dev                 # HTTP 3002, gRPC 50051
cd pedidos && npm run dev                    # HTTP 3000, cliente gRPC a localhost:50051
cd inventario && RETARDO_MS=3000 npm run dev # para el caso 504
```

Pedidos usa `INVENTARIO_GRPC` (por defecto `localhost:50051`) y `TIMEOUT` (por defecto 2000 ms) como deadline de la llamada.

## Ejercicio 2: Reservar directo en Postman gRPC

| Petición | Resultado |
|---|---|
| `MOUSE-USB`, cantidad 0 | `INVALID_ARGUMENT` |
| `TABLET-10`, cantidad 1 | `NOT_FOUND` |
| `MOUSE-USB`, cantidad 999 | `FAILED_PRECONDITION` (disponible 40) |
| `MOUSE-USB`, cantidad 30 | `{ sku: "MOUSE-USB", reservado: 30, restante: 10 }` |

Capturas: `capturas/`

## Ejercicio 4: Pedidos → Inventario

| Escenario | HTTP | gRPC |
|---|---|---|
| 1er pedido 15 MARQUEZ-USB | 201 (restante 10) | OK |
| 2º pedido 15 MARQUEZ-USB | 409 | FAILED_PRECONDITION |
| Inventario detenido | 503 | UNAVAILABLE |
| Inventario con RETARDO_MS=3000 | 504 (~2 s) | DEADLINE_EXCEEDED |
| GET /stock/MARQUEZ-USB 3 s después | 200, `disponible: 10` | — |

## Ejercicio 5: Análisis

**¿Se descontó el stock en el caso 504?**
Sí. Pedidos dejó de esperar a los 2 s y respondió 504, pero Inventario no se enteró: terminó su espera de 3 s, comprobó y descontó; el GET posterior muestra 10 en vez de 25. El 504 solo significa «no sé qué pasó», no «no pasó». Si Pedidos repitiera la llamada «por si acaso», reservaría dos veces (otras 15 unidades, o un 409 falso si ya no alcanza) para un solo pedido que ni siquiera quedó registrado. Para reintentar sin peligro haría falta un identificador de reserva (idempotencia), para que Inventario reconozca la repetición.

**Cambiar `cantidad = 2` por `= 3` solo en la copia de Pedidos**
*Predicción (antes de probar):* gRPC no da error de conexión; Pedidos envía la cantidad en el campo 3, Inventario no conoce ese campo y lo ignora, así que lee `cantidad` con su valor por defecto 0 y responde INVALID_ARGUMENT → 400.
*Resultado:* exactamente eso. `POST /pedidos {MARQUEZ-USB, 15}` → 400 `"cantidad debe ser un entero mayor que 0"` y el stock siguió en 25. En protobuf lo que viaja es el número del campo, no el nombre: si cambia el número, el contrato se rompe en silencio. Volví a dejar `= 2`.
