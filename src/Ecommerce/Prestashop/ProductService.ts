import { ApiService } from '../../Core/ApiService';
import {EProduct} from "../../Models/EProduct";
import {handleError} from '../../Utils/ErrorHandler';
import {ProductServiceBase} from "../Base/ProductServiceBase";
import {filterNonWritableFields} from '../../Utils/Utils';
import * as console from "node:console";


export class ProductService implements ProductServiceBase {
    constructor(private api: ApiService) {}

    async getAll(): Promise<EProduct[]> {
        try {
            const response = await this.api.get("/products");

            const products = response?.prestashop?.products?.product;

            if (!products) return [];

            return Array.isArray(products) ? products : [products];
        } catch (error) {
            handleError(error);
        }
    }

    async getById(id: number): Promise<EProduct> {
        try {
            const response = await this.api.get(`/products/${id}`);
            return response?.prestashop?.product;
        } catch (error) {
            handleError(error);
        }
    }

    async getByFilter(
        filters: Record<string, string | number>
    ): Promise<EProduct[] | null> {
        try {
            const response = await this.api.get("/products", {
                ...Object.fromEntries(
                    Object.entries(filters).map(([k, v]) => [
                        `filter[${k}]`,
                        `[${v}]`,
                    ])
                ),
            });

            const products = response?.prestashop?.products?.product;

            if (!products) return [];

            return Array.isArray(products) ? products : [products];
        } catch (error) {
            handleError(error);
        }
    }

    async getPage(
        start: number,
        pageSize: number,
        sourceShopId?: number
    ): Promise<EProduct[]> {
        try {
            const params: any = {
                display: "full",
                limit: `${start},${pageSize}`,
                sort: "[id_ASC]",
            };

            if (sourceShopId) {
                params.id_shop = sourceShopId;
            }

            const response = await this.api.get("/products", params);

            const products = response?.prestashop?.products?.product;

            if (!products) return [];

            return Array.isArray(products) ? products : [products];
        } catch (error) {
            handleError(error);
        }
    }

    async create(product: EProduct): Promise<number> {
        throw new Error("Not implemented");
    }

    async update(id: number, product: EProduct): Promise<EProduct> {
        throw new Error("Not implemented");
    }

    async delete(id: number): Promise<boolean> {
        throw new Error("Not implemented");
    }
async getPageByManufacturer(
    manufacturerId: number,
    start: number,
    pageSize: number
): Promise<EProduct[]> {
    try {
console.log("🌐 LLAMADA A PRESTASHOP (PRODUCTS BY MANUFACTURER)", {
    manufacturerId,
    start,
    pageSize
});

        const params: any = {
            display: "full",
            [`filter[id_manufacturer]`]: `[${manufacturerId}]`,
            limit: `${start},${pageSize}`,
            sort: "[id_ASC]",
        };

        const response = await this.api.get("/products", params);

        const products = response?.prestashop?.products?.product;

        if (!products) {
            return [];
        }

        return Array.isArray(products) ? products : [products];
    } catch (error) {
        handleError(error);
    }
}
}
