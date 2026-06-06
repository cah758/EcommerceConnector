import {EcommerceBase} from "../Base/EcommerceBase";

import {ApiService} from "../../Core/ApiService";

import {ProductService} from "./ProductService";
import {ProductOptionService} from "./ProductOptionService";
import {ProductOptionValueService} from "./ProductOptionValueService";
import {CombinationService} from "./CombinationService";
import {StockService} from "./StockService";
import {ManufacturerService} from "./ManufacturerService";
import {OrderService} from "./OrderService";
import {CustomerService} from "./CustomerService";
import {CategoryService} from "./CategoryService";
import {XmlParserAdapter} from "../../Core/XmlParserAdapter";

export class Prestashop extends EcommerceBase{

    private api: ApiService;

    // Sobrecargas de constructor
    constructor(api: ApiService);
    constructor(url: string, apiKey: string);

    // Implementación única que maneja ambas firmas
    constructor(param1: ApiService | string, param2?: string) {
        super();
        if (typeof param1 === "string" && typeof param2 === "string") {
            const credentials = { username: param2, password: "" };
            const responseParser = new XmlParserAdapter();
            const contentType = 'application/xml';
            const accept = 'application/xml';
            // Si se pasan url y apiKey, crea una instancia de ApiService usando esos parámetros
            this.api = new ApiService(param1, credentials,responseParser, contentType,accept);
        } else {
            if (typeof param1 !== "string"){
            // En otro caso, se asume que param1 es una instancia de ApiService
            this.api = param1;
            }
        }
        this.init();
    }

    private async init(): Promise<void> {
        this.products = new ProductService(this.api);
        this.productOptions = new ProductOptionService(this.api);
        this.productValues = new ProductOptionValueService(this.api);
        this.combinations = new CombinationService(this.api);
        this.stocks = new StockService(this.api);
        this.manufacturers = new ManufacturerService(this.api);
        this.orders = new OrderService(this.api);
        this.customers = new CustomerService(this.api);
        this.categories = new CategoryService(this.api);
    }

}
