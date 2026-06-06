import {OrderServiceBase} from "../Base/OrderServiceBase";
import {ApiService} from "../../Core/ApiService";
import {EOrder} from "../../Models/EOrder";
import {handleError} from "../../Utils/ErrorHandler";


export class OrderService  implements  OrderServiceBase{
    private api: ApiService;

    constructor(api: ApiService) {
        this.api = api;
    }

    // Crear nuevo pedido
    async create(order: EOrder): Promise<number> {
        try {
            const response = await this.api.post('order', order);
            return response.prestashop?.order;
        } catch (error) {
            handleError(error);
        }

    }

    // Obtener pedido por ID
    async getById(id: number): Promise<EOrder> {
        try {
            const response = await this.api.get(`/orders/${id}`);
            return response.prestashop.order;
        }   catch(error) {
            handleError(error);
        }
    }

    // Actualizar pedido existente
    async update(id: number, order: EOrder): Promise<EOrder> {
        try {
            const response = await this.api.put('order', id, order);
            return response.prestashop?.order;
        }  catch (error) {
            handleError(error);
        }

    }

    // Eliminar pedido por ID
    async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`/orders/${id}`);
        }   catch(error) {
            handleError(error);
        }
    }

    async getAll(): Promise<EOrder[]> {
        try {
            const response = await this.api.get(`/orders`);
            return Array.isArray(response.prestashop.orders.order)
                ? response.prestashop.orders.order
                : [response.prestashop.orders.order];
        } catch (error) {
            handleError(error);
        }

    }
    async getByFilter(filters: Record<string, string | number>): Promise<EOrder[] | null> {
        try {
            // Construir manualmente los parámetros de la consulta
            const queryParams = Object.entries(filters)
                .map(([key, value]) => `filter[${key}]=[${value}]`)
                .join('&');

            // Agregar parámetros adicionales, como display=full
            const queryString = `${queryParams}&display=full`;

            // Construir la URL completa
            const url = `/orders?${queryString}`;

            // Realizar la solicitud
            const response = await this.api.get(url);

            // Verificar si hay resultados
            const orders = response.prestashop?.orders?.order;

            if (!orders) {
                return null;
            }

            // Manejar múltiples resultados
            return Array.isArray(orders) ? orders as EOrder[] : [orders as EOrder];
        } catch (error) {
            handleError(error);
        }
    }
}



