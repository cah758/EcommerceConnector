"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategoryService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
const Utils_1 = require("../../Utils/Utils");
class CategoryService {
    api;
    nonWritableFields = [
        'level_depth',
        'nb_products_recursive'
    ];
    constructor(apiService) {
        this.api = apiService;
    }
    /**
     * Crea una nueva categoría.
     * @param category Datos de la categoría.
     * @returns ID de la categoría creada.
     */
    async create(category) {
        try {
            const response = await this.api.post('categories', category);
            return response.prestashop?.category?.id;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtiene una categoría por ID.
     * @param id ID de la categoría.
     * @returns Datos de la categoría.
     */
    async getById(id) {
        try {
            const response = await this.api.get(`categories/${id}`);
            return response.prestashop?.category;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtiene todas las categorías.
     * @returns Lista de categorías.
     */
    async getAll() {
        try {
            const response = await this.api.get('categories', { params: { display: 'full' } });
            const categories = response.data?.prestashop?.categories?.category;
            return Array.isArray(categories) ? categories : [categories];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Actualiza una categoría existente.
     * @param id ID de la categoría a actualizar.
     * @param category Datos a actualizar.
     */
    async update(id, category) {
        try {
            const filteredData = (0, Utils_1.filterNonWritableFields)(this.nonWritableFields, category);
            const response = await this.api.put('categories', id, filteredData);
            return response.prestashop?.category;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Elimina una categoría por ID.
     * @param id ID de la categoría.
     */
    async delete(id) {
        try {
            return await this.api.delete(`categories/${id}`);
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
            const url = `/categories?${queryString}`;
            // Realizar la solicitud
            const response = await this.api.get(url);
            // Verificar si hay resultados
            const categories = response.prestashop?.categories?.category;
            if (!categories) {
                return null;
            }
            // Manejar múltiples resultados
            return Array.isArray(categories) ? categories : [categories];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
}
exports.CategoryService = CategoryService;
//# sourceMappingURL=CategoryService.js.map