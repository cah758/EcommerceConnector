"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShopifyStockGateway = void 0;
const normalizeBarcode = (s) => String(s ?? "").trim().replace(/\s+/g, "");
class ShopifyStockGateway {
    api;
    locationId;
    activateInventoryIfMissing;
    platformName = "shopify";
    variantCache = new Map();
    constructor(api, 
    /** Shopify location GID: gid://shopify/Location/123456789 */
    locationId, activateInventoryIfMissing = false) {
        this.api = api;
        this.locationId = locationId;
        this.activateInventoryIfMissing = activateInventoryIfMissing;
        if (!locationId)
            throw new Error("Falta SHOPIFY_LOCATION_ID");
    }
    async syncStockByBarcode(input) {
        const sku = normalizeBarcode(input.barcode);
        if (!sku) {
            console.warn("⚠️ No se puede sincronizar Shopify sin CODBARRAS2/SKU", input);
            return false;
        }
        const variant = await this.findVariantBySku(sku, input.productId);
        if (!variant?.inventoryItem?.id) {
            console.warn("⚠️ No existe variante Shopify con SKU o no tiene inventoryItem", {
                productId: input.productId,
                talla: input.talla,
                color: input.color,
                sku,
            });
            return false;
        }
        await this.setInventoryQuantity(variant.inventoryItem.id, input.quantity, sku);
        console.log("✅ Stock actualizado en Shopify", {
            productId: input.productId,
            talla: input.talla,
            color: input.color,
            sku,
            variantId: variant.id,
            inventoryItemId: variant.inventoryItem.id,
            locationId: this.locationId,
            quantity: input.quantity,
        });
        return true;
    }
    async listVariantsPage(first, after) {
        const query = `
            query VariantsPage($first: Int!, $after: String) {
                productVariants(first: $first, after: $after) {
                    nodes {
                        id
                        sku
                        displayName
                        product { legacyResourceId title }
                        inventoryItem { id }
                    }
                    pageInfo { hasNextPage endCursor }
                }
            }
        `;
        const data = await this.api.graphql(query, {
            first: Math.max(1, Math.min(250, Math.trunc(first))),
            after: after ?? null,
        });
        return {
            variants: data.productVariants.nodes ?? [],
            pageInfo: data.productVariants.pageInfo,
        };
    }
    async syncStockForVariant(variant, quantity) {
        const sku = normalizeBarcode(variant.sku);
        if (!sku) {
            console.warn("⚠️ Variante Shopify omitida sin SKU", {
                variantId: variant.id,
                displayName: variant.displayName,
            });
            return false;
        }
        if (!variant.inventoryItem?.id) {
            console.warn("⚠️ Variante Shopify sin inventoryItem", {
                variantId: variant.id,
                sku,
                displayName: variant.displayName,
            });
            return false;
        }
        await this.setInventoryQuantity(variant.inventoryItem.id, quantity, sku);
        console.log("✅ Stock actualizado en Shopify", {
            sku,
            variantId: variant.id,
            inventoryItemId: variant.inventoryItem.id,
            productId: variant.product?.legacyResourceId,
            locationId: this.locationId,
            quantity,
        });
        return true;
    }
    async findVariantBySku(sku, productId) {
        const normalizedSku = normalizeBarcode(sku);
        const cacheKey = `${productId ?? "*"}|${normalizedSku}`;
        if (this.variantCache.has(cacheKey))
            return this.variantCache.get(cacheKey);
        const query = `
            query VariantBySku($query: String!) {
                productVariants(first: 10, query: $query) {
                    nodes {
                        id
                        sku
                        displayName
                        product { legacyResourceId title }
                        inventoryItem { id }
                    }
                }
            }
        `;
        const data = await this.api.graphql(query, {
            query: `sku:${this.escapeSearchValue(normalizedSku)}`,
        });
        const exactMatches = (data.productVariants.nodes ?? []).filter((variant) => normalizeBarcode(variant.sku) === normalizedSku);
        const productScoped = productId
            ? exactMatches.filter((variant) => Number(variant.product?.legacyResourceId) === Number(productId))
            : exactMatches;
        const matches = productScoped.length ? productScoped : exactMatches;
        if (matches.length === 1) {
            this.variantCache.set(cacheKey, matches[0]);
            return matches[0];
        }
        if (matches.length === 0) {
            console.warn("⚠️ No se encontró variante Shopify por SKU", { productId, sku: normalizedSku });
        }
        else {
            console.warn("⚠️ SKU ambiguo en Shopify: varias variantes coinciden", {
                productId,
                sku: normalizedSku,
                matches: matches.map((variant) => ({
                    id: variant.id,
                    sku: variant.sku,
                    productId: variant.product?.legacyResourceId,
                    displayName: variant.displayName,
                })),
            });
        }
        this.variantCache.set(cacheKey, null);
        return null;
    }
    async setInventoryQuantity(inventoryItemId, quantity, sku) {
        const mutation = `
            mutation SetInventory($input: InventorySetQuantitiesInput!) {
                inventorySetQuantities(input: $input) {
                    inventoryAdjustmentGroup { createdAt reason changes { name delta } }
                    userErrors { field message }
                }
            }
        `;
        const input = {
            name: "available",
            reason: "correction",
            ignoreCompareQuantity: true,
            quantities: [
                {
                    inventoryItemId,
                    locationId: this.locationId,
                    quantity,
                },
            ],
        };
        const data = await this.api.graphql(mutation, { input });
        const errors = data.inventorySetQuantities.userErrors ?? [];
        if (!errors.length)
            return;
        const message = errors.map((e) => e.message).join(" | ");
        if (this.activateInventoryIfMissing && /inventory item is not stocked at the location|not stocked/i.test(message)) {
            await this.activateInventoryAtLocation(inventoryItemId);
            const retry = await this.api.graphql(mutation, { input });
            const retryErrors = retry.inventorySetQuantities.userErrors ?? [];
            if (!retryErrors.length)
                return;
            throw new Error(`Shopify inventorySetQuantities userErrors tras activar SKU ${sku}: ${JSON.stringify(retryErrors)}`);
        }
        throw new Error(`Shopify inventorySetQuantities userErrors para SKU ${sku}: ${JSON.stringify(errors)}`);
    }
    async activateInventoryAtLocation(inventoryItemId) {
        const mutation = `
            mutation InventoryActivate($inventoryItemId: ID!, $locationId: ID!) {
                inventoryActivate(inventoryItemId: $inventoryItemId, locationId: $locationId) {
                    inventoryLevel { id }
                    userErrors { field message }
                }
            }
        `;
        const data = await this.api.graphql(mutation, {
            inventoryItemId,
            locationId: this.locationId,
        });
        const errors = data.inventoryActivate.userErrors ?? [];
        if (errors.length) {
            throw new Error(`Shopify inventoryActivate userErrors: ${JSON.stringify(errors)}`);
        }
    }
    escapeSearchValue(value) {
        return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    }
}
exports.ShopifyStockGateway = ShopifyStockGateway;
//# sourceMappingURL=ShopifyStockGateway.js.map