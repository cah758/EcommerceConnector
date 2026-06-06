"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductService = void 0;
const ErrorHandler_1 = require("../../Utils/ErrorHandler");
const console = __importStar(require("node:console"));
class ProductService {
    api;
    constructor(api) {
        this.api = api;
    }
    async getAll() {
        try {
            const response = await this.api.get("/products");
            const products = response?.prestashop?.products?.product;
            if (!products)
                return [];
            return Array.isArray(products) ? products : [products];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    async getById(id) {
        try {
            const response = await this.api.get(`/products/${id}`);
            return response?.prestashop?.product;
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    async getByFilter(filters) {
        try {
            const response = await this.api.get("/products", {
                ...Object.fromEntries(Object.entries(filters).map(([k, v]) => [
                    `filter[${k}]`,
                    `[${v}]`,
                ])),
            });
            const products = response?.prestashop?.products?.product;
            if (!products)
                return [];
            return Array.isArray(products) ? products : [products];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    async getPage(start, pageSize, sourceShopId) {
        try {
            const params = {
                display: "full",
                limit: `${start},${pageSize}`,
                sort: "[id_ASC]",
            };
            if (sourceShopId) {
                params.id_shop = sourceShopId;
            }
            const response = await this.api.get("/products", params);
            const products = response?.prestashop?.products?.product;
            if (!products)
                return [];
            return Array.isArray(products) ? products : [products];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
    async create(product) {
        throw new Error("Not implemented");
    }
    async update(id, product) {
        throw new Error("Not implemented");
    }
    async delete(id) {
        throw new Error("Not implemented");
    }
    async getPageByManufacturer(manufacturerId, start, pageSize) {
        try {
            console.log("🌐 LLAMADA A PRESTASHOP (PRODUCTS BY MANUFACTURER)", {
                manufacturerId,
                start,
                pageSize
            });
            const params = {
                display: "full",
                [`filter[id_manufacturer]`]: `[${manufacturerId}]`,
                limit: `${start},${pageSize}`,
                sort: "[id_ASC]",
            };
            const response = await this.api.get("/products", params);
            const products = response?.prestashop?.products?.product;
            if (!products) {
                return [];
            }
            return Array.isArray(products) ? products : [products];
        }
        catch (error) {
            (0, ErrorHandler_1.handleError)(error);
        }
    }
}
exports.ProductService = ProductService;
//# sourceMappingURL=ProductService.js.map