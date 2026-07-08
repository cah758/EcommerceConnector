import axios, { AxiosInstance } from "axios";

export type ShopifyGraphqlResponse<T> = {
    data?: T;
    errors?: Array<{ message: string; [key: string]: any }>;
};

export class ShopifyApiService {
    private client: AxiosInstance;

    constructor(
        shopDomainOrBaseUrl: string,
        accessToken: string,
        apiVersion = "2025-01"
    ) {
        if (!shopDomainOrBaseUrl) throw new Error("Falta SHOPIFY_SHOP_DOMAIN o SHOPIFY_BASE_URL");
        if (!accessToken) throw new Error("Falta SHOPIFY_ACCESS_TOKEN");

        const normalized = shopDomainOrBaseUrl.startsWith("http")
            ? shopDomainOrBaseUrl.replace(/\/$/, "")
            : `https://${shopDomainOrBaseUrl.replace(/\/$/, "")}`;

        const baseURL = normalized.includes("/admin/api/")
            ? normalized
            : `${normalized}/admin/api/${apiVersion}`;

        this.client = axios.create({
            baseURL,
            headers: {
                "X-Shopify-Access-Token": accessToken,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        });
    }

    public async graphql<T>(query: string, variables?: Record<string, any>): Promise<T> {
        const response = await this.client.post<ShopifyGraphqlResponse<T>>("/graphql.json", {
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
