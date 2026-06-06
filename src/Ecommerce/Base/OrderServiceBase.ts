import {EOrder} from "../../Models/EOrder";

export interface OrderServiceBase {
    getAll():  Promise<EOrder[]>;
    getById(id: number): Promise<EOrder>;
    create(order: EOrder): Promise<number>;
    update(id: number, order: EOrder): Promise<EOrder>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<EOrder[] | null>;
}
