"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CombinationService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
class CombinationService {
    api;
    constructor(api) {
        this.api = api;
    }
    async getAll() {
        try {
            const response = await this.api.get(`/combinations?display=full`);
            const combs = response.prestashop?.combinations?.combination;
            if (!combs)
                return [];
            return Array.isArray(combs) ? combs : [combs];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Obtener combinación por ID
    async getById(id) {
        try {
            const response = await this.api.get(`/combinations/${id}`);
            return response.prestashop?.combination;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Obtener todas las combinaciones de un producto
    async getByProductId(productId) {
        try {
            const response = await this.api.get(`/combinations`, { filter: { id_product: productId }, display: "full" });
            const combs = response.prestashop?.combinations?.combination;
            if (!combs)
                return [];
            return Array.isArray(combs) ? combs : [combs];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Crear nueva combinación
    async create(combination) {
        try {
            const response = await this.api.post('combinations', combination);
            return response.prestashop?.combination?.id;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Actualizar combinación existente
    async update(id, combination) {
        try {
            const response = await this.api.put('combinations', id, combination);
            return response.prestashop?.combination;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // Eliminar combinación por ID
    async delete(id) {
        try {
            return await this.api.delete(`/combinations/${id}`);
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * getByFilter con soporte de paginación y orden estable.
     * Ejemplo:
     *  getByFilter({ id: `>${cursor}` }, { limit: "0,500", sort: "id_ASC" })
     */
    async getByFilter(filters, options) {
        try {
            const parts = [];
            for (const [key, value] of Object.entries(filters ?? {})) {
                parts.push(`filter[${encodeURIComponent(key)}]=[${encodeURIComponent(String(value))}]`);
            }
            parts.push(`display=${encodeURIComponent(options?.display ?? "full")}`);
            if (options?.limit)
                parts.push(`limit=${encodeURIComponent(options.limit)}`);
            if (options?.sort)
                parts.push(`sort=${encodeURIComponent(options.sort)}`);
            const url = `/combinations?${parts.join("&")}`;
            const response = await this.api.get(url);
            const combinations = response.prestashop?.combinations?.combination;
            if (!combinations)
                return null;
            return Array.isArray(combinations) ? combinations : [combinations];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    // (Tu mapToCombinationModel lo dejo por si lo usas en el futuro; no lo toco)
    mapToCombinationModel(combinationData) {
        return {
            id: parseInt(combinationData.id, 10),
            id_product: parseInt(combinationData.id_product, 10),
            ean13: combinationData.ean13,
            isbn: combinationData.isbn,
            upc: combinationData.upc,
            mpn: combinationData.mpn,
            reference: combinationData.reference,
            supplier_reference: combinationData.supplier_reference,
            wholesale_price: parseFloat(combinationData.wholesale_price) || undefined,
            price: parseFloat(combinationData.price) || undefined,
            ecotax: parseFloat(combinationData.ecotax) || undefined,
            weight: parseFloat(combinationData.weight) || undefined,
            unit_price_impact: parseFloat(combinationData.unit_price_impact) || undefined,
            minimal_quantity: parseInt(combinationData.minimal_quantity, 10),
            low_stock_threshold: combinationData.low_stock_threshold
                ? parseInt(combinationData.low_stock_threshold, 10)
                : undefined,
            low_stock_alert: combinationData.low_stock_alert === '1',
            default_on: combinationData.default_on === '1',
            available_date: combinationData.available_date,
            associations: {
                product_option_values: {
                    product_option_value: combinationData.associations?.product_option_values?.product_option_value?.map((value) => ({ id: parseInt(value.id, 10) })) || [],
                },
                images: {
                    image: combinationData.associations?.images?.image?.map((image) => ({
                        id: parseInt(image.id, 10),
                    })) || [],
                },
            },
        };
    }
}
exports.CombinationService = CombinationService;
//# sourceMappingURL=CombinationService.js.map