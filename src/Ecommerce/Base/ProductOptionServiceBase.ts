import {ProductOption} from "../../Models/EProduct";

export interface ProductOptionServiceBase {
    getAll(): Promise<ProductOption[]>;
    getById(id: number): Promise<ProductOption>;
    create(productOption: ProductOption): Promise<number>;
    update(id: number, productOption: ProductOption): Promise<ProductOption>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<ProductOption[] | null>;
}
