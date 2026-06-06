import { EProduct } from "../../Models/EProduct";

export interface ProductServiceBase {
    getAll(): Promise<EProduct[]>;
    getById(id: number): Promise<EProduct>;
    create(product: EProduct): Promise<number>;
    update(id: number, product: EProduct): Promise<EProduct>;
    delete(id: number): Promise<boolean>;

    getByFilter(
        filters: Record<string, string | number>
    ): Promise<EProduct[] | null>;

    getPage(
        start: number,
        pageSize: number,
        sourceShopId?: number
    ): Promise<EProduct[]>;
getPageByManufacturer(
    manufacturerId: number,
    start: number,
    pageSize: number
): Promise<EProduct[]>;
}
