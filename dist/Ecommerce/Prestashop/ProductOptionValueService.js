"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductOptionValueService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
const XmlParser_1 = require("../../Utils/XmlParser");
const console = __importStar(require("node:console"));
class ProductOptionValueService {
    api;
    constructor(apiService) {
        this.api = apiService;
    }
    /**
     * Crea un nuevo valor de opción de producto.
     * @param productOptionValue Datos del valor a crear.
     * @returns ID del valor creado.
     */
    async create(productOptionValue) {
        try {
            const response = await this.api.post('product_option_values', productOptionValue);
            return response.data?.product_option_value?.id;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtiene un valor de opción de producto por ID.
     * @param id ID del valor.
     * @returns Datos del valor de opción de producto.
     */
    async getById(id) {
        try {
            const response = await this.api.get(`product_option_values/${id}`);
            return response.prestashop.product_option_value;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtiene todos los valores de opciones de producto.
     * @returns Lista de valores de opciones de producto.
     */
    async getAll() {
        try {
            const response = await this.api.get('product_option_values?display=full');
            let values = response.prestashop?.product_option_values?.product_option_value;
            values = ((0, XmlParser_1.normalizePrestaShopResponse)(values));
            values = Array.isArray(values) ? values : values ? [values] : [];
            return values;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Actualiza un valor de opción de producto existente.
     * @param id ID del valor a actualizar.
     * @param productOptionValue Datos a actualizar.
     */
    async update(id, productOptionValue) {
        try {
            const response = await this.api.put('product_option_values', id, productOptionValue);
            return response.prestashop?.product_option_value;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Elimina un valor de opción de producto por ID.
     * @param id ID del valor.
     */
    async delete(id) {
        try {
            return await this.api.delete(`product_option_values/${id}`);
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
            const url = `/product_option_values?${queryString}`;
            // Realizar la solicitud
            const response = await this.api.get(url);
            // Verificar si hay resultados
            const product_option_values = response.prestashop?.product_option_values?.product_option_value;
            if (!product_option_values) {
                console.log(`[LOG]: No se encontró ningún ProductOption con los filtros proporcionados:`, filters);
                return null;
            }
            // Manejar múltiples resultados
            return Array.isArray(product_option_values) ? product_option_values : [product_option_values];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
}
exports.ProductOptionValueService = ProductOptionValueService;
//# sourceMappingURL=ProductOptionValueService.js.map