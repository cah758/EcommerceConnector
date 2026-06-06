import { ProductOptionValue} from "../../Models/EProduct";

export interface ProductOptionValueServiceBase {
    getAll(): Promise<ProductOptionValue[]>;
    getById(id: number): Promise<ProductOptionValue>;
    create(productOptionValue: ProductOptionValue): Promise<number>;
    update(id: number, productOptionValue: ProductOptionValue): Promise<ProductOptionValue>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<ProductOptionValue[] | null>;
}
