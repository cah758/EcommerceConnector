"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Prestashop = void 0;
const EcommerceBase_1 = require("../Base/EcommerceBase");
const ApiService_1 = require("../../Core/ApiService");
const ProductService_1 = require("./ProductService");
const ProductOptionService_1 = require("./ProductOptionService");
const ProductOptionValueService_1 = require("./ProductOptionValueService");
const CombinationService_1 = require("./CombinationService");
const StockService_1 = require("./StockService");
const ManufacturerService_1 = require("./ManufacturerService");
const OrderService_1 = require("./OrderService");
const CustomerService_1 = require("./CustomerService");
const CategoryService_1 = require("./CategoryService");
const XmlParserAdapter_1 = require("../../Core/XmlParserAdapter");
class Prestashop extends EcommerceBase_1.EcommerceBase {
    api;
    // Implementación única que maneja ambas firmas
    constructor(param1, param2) {
        super();
        if (typeof param1 === "string" && typeof param2 === "string") {
            const credentials = { username: param2, password: "" };
            const responseParser = new XmlParserAdapter_1.XmlParserAdapter();
            const contentType = 'application/xml';
            const accept = 'application/xml';
            // Si se pasan url y apiKey, crea una instancia de ApiService usando esos parámetros
            this.api = new ApiService_1.ApiService(param1, credentials, responseParser, contentType, accept);
        }
        else {
            if (typeof param1 !== "string") {
                // En otro caso, se asume que param1 es una instancia de ApiService
                this.api = param1;
            }
        }
        this.init();
    }
    async init() {
        this.products = new ProductService_1.ProductService(this.api);
        this.productOptions = new ProductOptionService_1.ProductOptionService(this.api);
        this.productValues = new ProductOptionValueService_1.ProductOptionValueService(this.api);
        this.combinations = new CombinationService_1.CombinationService(this.api);
        this.stocks = new StockService_1.StockService(this.api);
        this.manufacturers = new ManufacturerService_1.ManufacturerService(this.api);
        this.orders = new OrderService_1.OrderService(this.api);
        this.customers = new CustomerService_1.CustomerService(this.api);
        this.categories = new CategoryService_1.CategoryService(this.api);
    }
}
exports.Prestashop = Prestashop;
//# sourceMappingURL=Prestashop.js.map