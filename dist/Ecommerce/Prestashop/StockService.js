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
exports.StockService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
const console = __importStar(require("node:console"));
class StockService {
    api;
    constructor(api) {
        this.api = api;
    }
    /**
     * Crear un nuevo stock.
     * @param stockData Datos del nuevo stock.
     * @returns ID del stock creado.
     */
    async create(stockData) {
        try {
            const response = await this.api.post('stock_availables', { stock_available: stockData });
            return response.prestashop?.stock_available?.id;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtener un stock por ID.
     * @param id ID del stock.
     * @returns Datos del stock.
     */
    async getById(id) {
        try {
            const response = await this.api.get(`stock_availables/${id}`);
            // Si tu ApiService ya devuelve response.prestashop..., aquí podría venir "plano"
            // pero lo mantenemos consistente con tu librería.
            return this.mapToStockModel(response.prestashop?.stock_available);
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Actualizar un stock existente.
     * PrestaShop requiere:
     * - PUT /stock_availables/{id}
     * - body envuelto en <stock_available>...</stock_available>
     * - <id> dentro del body
     */
    async update(id, stockData) {
        try {
            const realId = stockData?.id ?? id;
            if (!realId) {
                throw new Error('El ID del stock es obligatorio para actualizarlo.');
            }
            // Asegurar que el ID viaja en el body (PS lo exige al modificar)
            const payload = {
                stock_available: {
                    ...stockData,
                    id: realId,
                },
            };
            const response = await this.api.put(`stock_availables`, realId, payload);
            return this.mapToStockModel(response.prestashop?.stock_available);
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Eliminar un stock por ID.
     * @param id ID del stock.
     */
    async delete(id) {
        try {
            return await this.api.delete(`stock_availables/${id}`);
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    /**
     * Obtener un stock utilizando filtros.
     * @param filters Filtros dinámicos para buscar el stock.
     * @returns Lista de stocks que coinciden con los filtros.
     */
    async getByFilter(filters) {
        try {
            const queryParams = Object.entries(filters)
                .map(([key, value]) => `filter[${key}]=[${value}]`)
                .join('&');
            const query = `${queryParams}&display=full`;
            const endpoint = `/stock_availables?${query}`;
            const response = await this.api.get(endpoint);
            // ✅ IMPORTANTE: usar response.prestashop (no response.data)
            const stockData = response.prestashop?.stock_availables?.stock_available;
            if (!stockData) {
                console.log(`[LOG]: No se encontró stock con los filtros proporcionados:`, filters);
                return null;
            }
            // Normaliza: array o single
            const arr = Array.isArray(stockData) ? stockData : [stockData];
            return arr.map((x) => this.mapToStockModel(x));
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
            return null;
        }
    }
    async getAll() {
        try {
            const response = await this.api.get(`/stock_availables?display=full`);
            const stockData = response.prestashop?.stock_availables?.stock_available;
            if (!stockData)
                return [];
            const arr = Array.isArray(stockData) ? stockData : [stockData];
            return arr.map((x) => this.mapToStockModel(x));
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
            return [];
        }
    }
    // ============================================================
    // Helpers robustos XML -> JSON
    // ============================================================
    toText(value) {
        if (value === null || value === undefined)
            return undefined;
        if (typeof value === "string")
            return value;
        if (typeof value === "number")
            return String(value);
        // Casos típicos de XML->JSON
        if (typeof value === "object") {
            const v = value.value ??
                value["#text"] ??
                value._ ??
                value.$text ??
                value["$"]?.value;
            if (v !== undefined)
                return this.toText(v);
        }
        return undefined;
    }
    toNumber(value) {
        const t = this.toText(value);
        if (t === undefined)
            return undefined;
        const n = parseInt(t, 10);
        return Number.isFinite(n) ? n : undefined;
    }
    /**
     * Mapear los datos de la API al modelo StockAvailable.
     * (Robusto ante respuestas XML->JSON con estructuras raras)
     */
    mapToStockModel(stockData) {
        if (!stockData)
            return {};
        return {
            id: this.toNumber(stockData.id),
            id_product: this.toNumber(stockData.id_product),
            id_product_attribute: this.toNumber(stockData.id_product_attribute),
            id_shop: this.toNumber(stockData.id_shop),
            id_shop_group: this.toNumber(stockData.id_shop_group),
            quantity: this.toNumber(stockData.quantity),
            depends_on_stock: this.toText(stockData.depends_on_stock),
            out_of_stock: this.toText(stockData.out_of_stock),
            location: this.toText(stockData.location),
        };
    }
}
exports.StockService = StockService;
//# sourceMappingURL=StockService.js.map