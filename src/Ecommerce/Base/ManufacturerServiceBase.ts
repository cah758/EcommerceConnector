import {EManufacturer} from "../../Models/EManufacturer";

export interface ManufacturerServiceBase {
    getAll():  Promise<EManufacturer[]>;
    getById(id: number): Promise<EManufacturer>;
    create(manufacturer: EManufacturer): Promise<number>;
    update(id: number, product: EManufacturer): Promise<EManufacturer>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<EManufacturer[] | null>;
}
