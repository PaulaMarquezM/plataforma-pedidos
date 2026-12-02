import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

export const INVENTARIO_GRPC = process.env.INVENTARIO_GRPC ?? "localhost:50051";

const definicion = protoLoader.loadSync(path.join(__dirname, "../proto/inventario.proto"), {
    keepCase: true,
    defaults: true,
});
const paquete = grpc.loadPackageDefinition(definicion) as any;

export const clienteInventario = new paquete.inventario.Inventario(
    INVENTARIO_GRPC,
    grpc.credentials.createInsecure(),
);

export interface Reserva {
    sku: string;
    reservado: number;
    restante: number;
}

// Traducción de códigos gRPC a códigos HTTP que devuelve Pedidos.
export const HTTP_DE: Partial<Record<grpc.status, number>> = {
    [grpc.status.INVALID_ARGUMENT]: 400,
    [grpc.status.NOT_FOUND]: 404,
    [grpc.status.FAILED_PRECONDITION]: 409,
    [grpc.status.UNAVAILABLE]: 503,
    [grpc.status.DEADLINE_EXCEEDED]: 504,
};

// Llama a Inventario.Reservar con un plazo (deadline) de timeoutMs.
export function reservar(sku: string, cantidad: number, timeoutMs: number): Promise<Reserva> {
    return new Promise((resolve, reject) => {
        const deadline = new Date(Date.now() + timeoutMs);
        clienteInventario.reservar({ sku, cantidad }, { deadline }, (err: grpc.ServiceError | null, r: Reserva) => {
            if (err) reject(err);
            else resolve(r);
        });
    });
}
