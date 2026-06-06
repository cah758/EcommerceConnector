"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductOptionService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
const node_console_1 = __importDefault(require("node:console"));
class ProductOptionService {
    api;
    constructor(apiService) {
        this.api = apiService;
    }
    /**
     * Crea una nueva opción de producto.
     * @param productOption Datos de la nueva opción.
     * @returns ID de la opción creada.
     */
    async create(productOption) {
        try {
            const response = await this.api.post('product_options', productOption);
            return response.data?.product_option?.id;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtiene una opción de producto por ID.
     * @param id ID de la opción.
     * @returns Datos de la opción de producto.
     */
    async getById(id) {
        try {
            const response = await this.api.get(`product_options/${id}`);
            return response.data?.product_option;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtiene todas las opciones de producto.
     * @returns Lista de opciones de producto.
     */
    async getAll() {
        try {
            const response = await this.api.get('product_options', { params: { display: 'full' } });
            const options = response.data?.prestashop?.product_options?.product_option;
            return Array.isArray(options) ? options : [options];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Actualiza una opción de producto existente.
     * @param id ID de la opción a actualizar.
     * @param productOption Datos a actualizar.
     */
    async update(id, productOption) {
        try {
            const response = await this.api.put('product_options', id, { product_option: productOption });
            return response.data?.product_option;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Elimina una opción de producto por ID.
     * @param id ID de la opción.
     */
    async delete(id) {
        try {
            return await this.api.delete(`product_options/${id}`);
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
            const url = `/product_options?${queryString}`;
            // Realizar la solicitud
            const response = await this.api.get(url);
            // Verificar si hay resultados
            const product_options = response.prestashop?.product_options?.product_option;
            if (!product_options) {
                node_console_1.default.log(`[LOG]: No se encontró ningún ProductOption con los filtros proporcionados:`, filters);
                return null;
            }
            // Manejar múltiples resultados
            return Array.isArray(product_options) ? product_options : [product_options];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
}
exports.ProductOptionService = ProductOptionService;
//# sourceMappingURL=ProductOptionService.js.map