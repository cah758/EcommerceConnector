import {ECombination} from "../../Models/ECombination";

export interface CombinationServiceBase {
    getAll():  Promise<ECombination[]>;
    getById(id: number): Promise<ECombination>;
    create(combination: ECombination): Promise<number>;
    update(id: number, combination: ECombination): Promise<ECombination>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<ECombination[] | null>;
    getByProductId(id: number):Promise<ECombination[]>;
}
