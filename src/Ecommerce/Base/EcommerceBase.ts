import {ProductServiceBase} from "./ProductServiceBase";
import {ProductOptionServiceBase} from "./ProductOptionServiceBase";
import {ProductOptionValueServiceBase} from "./ProductOptionValueServiceBase";
import {CombinationServiceBase} from "./CombinationServiceBase";
import {StockServiceBase} from "./StockServiceBase";
import {ManufacturerServiceBase} from "./ManufacturerServiceBase";
import {OrderServiceBase} from "./OrderServiceBase";
import {CustomerServiceBase} from "./CustomerServiceBase";
import {ApiService} from "../../Core/ApiService";
import {CategoryServiceBase} from "./CategoryServiceBase";

export abstract class  EcommerceBase {

    products: ProductServiceBase;
    productOptions: ProductOptionServiceBase;
    productValues: ProductOptionValueServiceBase;
    combinations: CombinationServiceBase;
    stocks: StockServiceBase;
    manufacturers: ManufacturerServiceBase;
    orders: OrderServiceBase;
    customers: CustomerServiceBase;
    categories: CategoryServiceBase;
}
