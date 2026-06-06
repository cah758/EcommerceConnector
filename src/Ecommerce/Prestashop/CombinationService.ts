// src/Ecommerce/Prestashop/CombinationService.ts
import { ApiService } from '../../Core/ApiService';
import { ECombination } from '../../Models/ECombination';
import { handleError } from '../../Utils/ErrorHandler';
import { CombinationServiceBase } from "../Base/CombinationServiceBase";

export type CombinationQueryOptions = {
    display?: "full" | "minimal" | string;
    limit?: string; // "0,500"
    sort?: string;  // "id_ASC"
};

export class CombinationService implements CombinationServiceBase {
    private api: ApiService;

    constructor(api: ApiService) {
        this.api = api;
    }

    async getAll(): Promise<ECombination[]> {
        try {
            const response = await this.api.get(`/combinations?display=full`);
            const combs = response.prestashop?.combinations?.combination;
            if (!combs) return [];
            return Array.isArray(combs) ? combs : [combs];
        } catch (error) {
            handleError(error);
        }
    }

    // Obtener combinación por ID
    async getById(id: number): Promise<ECombination> {
        try {
            const response = await this.api.get(`/combinations/${id}`);
            return response.prestashop?.combination;
        } catch (error) {
            handleError(error);
        }
    }

    // Obtener todas las combinaciones de un producto
    async getByProductId(productId: number): Promise<ECombination[]> {
        try {
            const response = await this.api.get(`/combinations`, { filter: { id_product: productId }, display: "full" });
            const combs = response.prestashop?.combinations?.combination;
            if (!combs) return [];
            return Array.isArray(combs) ? combs : [combs];
        } catch (error) {
            handleError(error);
        }
    }

    // Crear nueva combinación
    async create(combination: ECombination): Promise<number> {
        try {
            const response = await this.api.post('combinations', combination);
            return response.prestashop?.combination?.id;
        } catch (error) {
            handleError(error);
        }
    }

    // Actualizar combinación existente
    async update(id: number, combination: ECombination): Promise<ECombination> {
        try {
            const response = await this.api.put('combinations', id, combination);
            return response.prestashop?.combination;
        } catch (error) {
            handleError(error);
        }
    }

    // Eliminar combinación por ID
    async delete(id: number): Promise<boolean> {
        try {
            return await this.api.delete(`/combinations/${id}`);
        } catch (error) {
            handleError(error);
        }
    }

    /**
     * getByFilter con soporte de paginación y orden estable.
     * Ejemplo:
     *  getByFilter({ id: `>${cursor}` }, { limit: "0,500", sort: "id_ASC" })
     */
    async getByFilter(
        filters: Record<string, string | number>,
        options?: CombinationQueryOptions
    ): Promise<ECombination[] | null> {
        try {
            const parts: string[] = [];

            for (const [key, value] of Object.entries(filters ?? {})) {
                parts.push(`filter[${encodeURIComponent(key)}]=[${encodeURIComponent(String(value))}]`);
            }

            parts.push(`display=${encodeURIComponent(options?.display ?? "full")}`);

            if (options?.limit) parts.push(`limit=${encodeURIComponent(options.limit)}`);
            if (options?.sort) parts.push(`sort=${encodeURIComponent(options.sort)}`);

            const url = `/combinations?${parts.join("&")}`;
            const response = await this.api.get(url);

            const combinations = response.prestashop?.combinations?.combination;
            if (!combinations) return null;

            return Array.isArray(combinations) ? (combinations as ECombination[]) : [combinations as ECombination];
        } catch (error) {
            handleError(error);
        }
    }

    // (Tu mapToCombinationModel lo dejo por si lo usas en el futuro; no lo toco)
    private mapToCombinationModel(combinationData: any): ECombination {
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
                    product_option_value: combinationData.associations?.product_option_values?.product_option_value?.map(
                        (value: any) => ({ id: parseInt(value.id, 10) })
                    ) || [],
                },
                images: {
                    image: combinationData.associations?.images?.image?.map((image: any) => ({
                        id: parseInt(image.id, 10),
                    })) || [],
                },
            },
        };
    }
}
