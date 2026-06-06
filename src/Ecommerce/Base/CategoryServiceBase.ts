import {ECategory} from "../../Models/ECategory";

export interface CategoryServiceBase {
    getAll():  Promise<ECategory[]>;
    getById(id: number): Promise<ECategory>;
    create(category: ECategory): Promise<number>;
    update(id: number, category: ECategory): Promise<ECategory>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<ECategory[] | null>;
}
