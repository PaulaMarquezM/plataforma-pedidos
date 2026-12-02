import path from "node:path"
import * as grpc from "@grpc/grpc-js"
import * as protoLoader from "@grpc/proto-loader"

const GRPC_PORT = Number(process.env.GRPC_PORT??50051);

const definicion = protoLoader.loadSync(path.join(__dirname,"../proto/inventario.proto"),{
keepCase: true,
defaults: true,
});
const paquete = grpc.loadPackageDefinition(definicion) as any;

interface Stock{
    sku: string;
    disponible: number;
}
interface SolicitdStock{
    sku: string;
}
interface SolicitudReserva{
    sku: string;
    cantidad: number;
}
interface Reserva{
    sku: string;
    reservado: number;
    restante: number;
}
const esperar = (ms:number) => new Promise<void>((r)=>setTimeout(r,ms));

export function iniciarGrpc(stock: Map<string, number>, retardoMs: number){

    async function  consultarStock(
        call: grpc.ServerUnaryCall<SolicitdStock,Stock>,
        callback: grpc.sendUnaryData<Stock>,
    ){
        if (retardoMs > 0) await esperar(retardoMs);
        const sku = call.request.sku;
        const disponible = stock.get(sku);
        if (disponible == undefined){
            callback({
                code: grpc.status.NOT_FOUND,
                message: 'Sku No encontrado '+ sku,
            }, null);
            return;
        }
        callback(null, {sku, disponible});
    }
    async function reservar(
        call: grpc.ServerUnaryCall<SolicitudReserva,Reserva>,
        callback: grpc.sendUnaryData<Reserva>,
    ){
        // El retardo va al inicio, antes de leer el stock.
        if (retardoMs > 0) await esperar(retardoMs);
        const {sku, cantidad} = call.request;
        if (!Number.isInteger(cantidad) || cantidad <= 0){
            callback({
                code: grpc.status.INVALID_ARGUMENT,
                message: 'cantidad debe ser un entero mayor que 0',
            }, null);
            return;
        }
        const disponible = stock.get(sku);
        if (disponible == undefined){
            callback({
                code: grpc.status.NOT_FOUND,
                message: 'Sku No encontrado '+ sku,
            }, null);
            return;
        }
        if (disponible < cantidad){
            callback({
                code: grpc.status.FAILED_PRECONDITION,
                message: `No hay stock suficiente para ${sku}: disponible ${disponible}, solicitado ${cantidad}`,
            }, null);
            return;
        }
        // Comprobar y descontar en el mismo paso (sin await entre medio).
        const restante = disponible - cantidad;
        stock.set(sku, restante);
        callback(null, {sku, reservado: cantidad, restante});
    }

    const servidor = new grpc.Server();
        servidor.addService(paquete.inventario.Inventario.service,{
        consultarStock:consultarStock,
        reservar:reservar,
    });

    servidor.bindAsync(`0.0.0.0:${GRPC_PORT}`, grpc.ServerCredentials.createInsecure(),
    (err) => {
        if (err) throw err;
        console.log("iniciar el servidor gRPC:"+ GRPC_PORT)
    }) 
}
