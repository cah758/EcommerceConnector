import {ECustomer} from "../../Models/ECustomer";

export interface CustomerServiceBase {
    getAll():  Promise<ECustomer[]>;
    getById(id: number): Promise<ECustomer>;
    create(customer: ECustomer): Promise<number>;
    update(id: number, customer: ECustomer): Promise<ECustomer>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<ECustomer[] | null>;
}
