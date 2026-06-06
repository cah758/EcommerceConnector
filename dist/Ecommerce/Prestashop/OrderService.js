"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
class OrderService {
    api;
    constructor(api) {
        this.api = api;
    }
    // Crear nuevo pedido
    async create(order) {
        try {
            const response = await this.api.post('order', order);
            return response.prestashop?.order;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Obtener pedido por ID
    async getById(id) {
        try {
            const response = await this.api.get(`/orders/${id}`);
            return response.prestashop.order;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Actualizar pedido existente
    async update(id, order) {
        try {
            const response = await this.api.put('order', id, order);
            return response.prestashop?.order;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Eliminar pedido por ID
    async delete(id) {
        try {
            return await this.api.delete(`/orders/${id}`);
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    async getAll() {
        try {
            const response = await this.api.get(`/orders`);
            return Array.isArray(response.prestashop.orders.order)
                ? response.prestashop.orders.order
                : [response.prestashop.orders.order];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    async getByFilter(filters) {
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
            return Array.isArray(orders) ? orders : [orders];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
}
exports.OrderService = OrderService;
//# sourceMappingURL=OrderService.js.map