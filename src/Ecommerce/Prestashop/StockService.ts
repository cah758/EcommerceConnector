import { ApiService } from '../../Core/ApiService';
import { StockAvailable } from "../../Models/EStock";
import { handleError } from '../../Utils/ErrorHandler';
import { StockServiceBase } from "../Base/StockServiceBase";
import * as console from "node:console";

export class StockService implements StockServiceBase {
    private api: ApiService;

    constructor(api: ApiService) {
        this.api = api;
    }

    /**
     * Crear un nuevo stock.
     * @param stockData Datos del nuevo stock.
     * @returns ID del stock creado.
     */
    async create(stockData: StockAvailable): Promise<number> {
        try {
            const response = await this.api.post('stock_availables', { stock_available: stockData });
            return response.prestashop?.stock_available?.id;
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtener un stock por ID.
     * @param id ID del stock.
     * @returns Datos del stock.
     */
    async getById(id: number): Promise<StockAvailable | null> {
        try {
            const response = await this.api.get(`stock_availables/${id}`);
            // Si tu ApiService ya devuelve response.prestashop..., aquí podría venir "plano"
            // pero lo mantenemos consistente con tu librería.
            return this.mapToStockModel(response.prestashop?.stock_available);
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Actualizar un stock existente.
     * PrestaShop requiere:
     * - PUT /stock_availables/{id}
     * - body envuelto en <stock_available>...</stock_available>
     * - <id> dentro del body
     */
    async update(id: number, stockData: StockAvailable): Promise<StockAvailable> {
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
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Eliminar un stock por ID.
     * @param id ID del stock.
     */
    async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`stock_availables/${id}`);
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * Obtener un stock utilizando filtros.
     * @param filters Filtros dinámicos para buscar el stock.
     * @returns Lista de stocks que coinciden con los filtros.
     */
    async getByFilter(filters: Record<string, string | number>): Promise<StockAvailable[] | null> {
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
        } catch (error) {
            handleError(error);
            return null;
        }
    }

    async getAll(): Promise<StockAvailable[]> {
        try {
            const response = await this.api.get(`/stock_availables?display=full`);
            const stockData = response.prestashop?.stock_availables?.stock_available;
            if (!stockData) return [];
            const arr = Array.isArray(stockData) ? stockData : [stockData];
            return arr.map((x) => this.mapToStockModel(x));
        } catch (error) {
            handleError(error);
            return [];
        }
    }

    // ============================================================
    // Helpers robustos XML -> JSON
    // ============================================================

    private toText(value: any): string | undefined {
        if (value === null || value === undefined) return undefined;
        if (typeof value === "string") return value;
        if (typeof value === "number") return String(value);

        // Casos típicos de XML->JSON
        if (typeof value === "object") {
            const v =
                value.value ??
                value["#text"] ??
                value._ ??
                value.$text ??
                value["$"]?.value;

            if (v !== undefined) return this.toText(v);
        }

        return undefined;
    }

    private toNumber(value: any): number | undefined {
        const t = this.toText(value);
        if (t === undefined) return undefined;
        const n = parseInt(t, 10);
        return Number.isFinite(n) ? n : undefined;
    }

    /**
     * Mapear los datos de la API al modelo StockAvailable.
     * (Robusto ante respuestas XML->JSON con estructuras raras)
     */
    private mapToStockModel(stockData: any): StockAvailable {
        if (!stockData) return {};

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
