"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomerService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
class CustomerService {
    api;
    constructor(api) {
        this.api = api;
    }
    // Obtener cliente por ID
    async getById(id) {
        try {
            const response = await this.api.get(`/customers/${id}`);
            return response.prestashop.customer;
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
            const url = `/customers?${queryString}`;
            // Realizar la solicitud
            const response = await this.api.get(url);
            // Verificar si hay resultados
            const customers = response.prestashop?.customers?.customer;
            if (!customers) {
                return null;
            }
            // Manejar múltiples resultados
            return Array.isArray(customers) ? customers : [customers];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Crear nuevo cliente
    async create(customer) {
        try {
            const response = await this.api.post('customer', customer);
            return response.prestashop?.customer?.id;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Actualizar cliente existente
    async update(id, customer) {
        try {
            const response = await this.api.put('customer', id, customer);
            return response.prestashop?.customer;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Eliminar cliente por ID
    async delete(id) {
        try {
            return await this.api.delete(`/customers/${id}`);
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    async getAll() {
        try {
            const response = await this.api.get(`/customers`);
            return Array.isArray(response.prestashop.customers.customer)
                ? response.prestashop.customers.customer
                : [response.prestashop.customers.customer];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
}
exports.CustomerService = CustomerService;
//# sourceMappingURL=CustomerService.js.map