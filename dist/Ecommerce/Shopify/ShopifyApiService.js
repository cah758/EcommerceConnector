"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShopifyApiService = void 0;
const axios_1 = __importDefault(require("axios"));
class ShopifyApiService {
    client;
    constructor(shopDomainOrBaseUrl, accessToken, apiVersion = "2025-01") {
        if (!shopDomainOrBaseUrl)
            throw new Error("Falta SHOPIFY_SHOP_DOMAIN o SHOPIFY_BASE_URL");
        if (!accessToken)
            throw new Error("Falta SHOPIFY_ACCESS_TOKEN");
        const normalized = shopDomainOrBaseUrl.startsWith("http")
            ? shopDomainOrBaseUrl.replace(/\/$/, "")
            : `https://${shopDomainOrBaseUrl.replace(/\/$/, "")}`;
        const baseURL = normalized.includes("/admin/api/")
            ? normalized
            : `${normalized}/admin/api/${apiVersion}`;
        this.client = axios_1.default.create({
            baseURL,
            headers: {
                "X-Shopify-Access-Token": accessToken,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        });
    }
    async graphql(query, variables) {
        const response = await this.client.post("/graphql.json", {
            query,
            variables,
        });
        if (response.data.errors?.length) {
            throw new Error(`Shopify GraphQL error: ${JSON.stringify(response.data.errors)}`);
        }
        if (!response.data.data) {
            throw new Error("Shopify GraphQL response sin data");
        }
        return response.data.data;
    }
}
exports.ShopifyApiService = ShopifyApiService;
//# sourceMappingURL=ShopifyApiService.js.map