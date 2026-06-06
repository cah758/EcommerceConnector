import {StockAvailable} from "../../Models/EStock";

export interface StockServiceBase {
    getAll(): Promise<StockAvailable[]>;
    getById(id: number): Promise<StockAvailable>;
    create(stockAvailable: StockAvailable): Promise<number>;
    update(id: number, stockAvailable: StockAvailable): Promise<StockAvailable>;
    delete(id: number): Promise<boolean>;
    getByFilter(filters: Record<string, string | number>): Promise<StockAvailable[] | null>;
}
