"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ManufacturerService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
class ManufacturerService {
    api;
    constructor(api) {
        this.api = api;
    }
    // Obtener fabricante por ID
    async getById(id) {
        try {
            const response = await this.api.get(`/manufacturers/${id}`);
            return response.prestashop.manufacturer;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Obtener todos los fabricantes
    async getAll() {
        try {
            const response = await this.api.get(`/manufacturers`);
            return Array.isArray(response.prestashop.manufacturers.manufacturer)
                ? response.prestashop.manufacturers.manufacturer
                : [response.prestashop.manufacturers.manufacturer];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Crear nuevo fabricante
    async create(manufacturer) {
        try {
            const response = await this.api.post('manufacturer', manufacturer);
            return response.prestashop?.manufacturer?.id;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Actualizar fabricante existente
    async update(id, manufacturer) {
        try {
            const response = await this.api.put('manufacturer', id, manufacturer);
            return response.prestashop?.manufacturer;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Eliminar fabricante por ID
    async delete(id) {
        try {
            return await this.api.delete(`/manufacturers/${id}`);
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
            const url = `/manufacturers?${queryString}`;
            // Realizar la solicitud
            const response = await this.api.get(url);
            // Verificar si hay resultados
            const manufacturers = response.prestashop?.manufacturers?.manufacturer;
            if (!manufacturers) {
                return null;
            }
            // Manejar múltiples resultados
            return Array.isArray(manufacturers) ? manufacturers : [manufacturers];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
}
exports.ManufacturerService = ManufacturerService;
//# sourceMappingURL=ManufacturerService.js.map