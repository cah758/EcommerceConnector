"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FeatureValueCombinationStockSyncService = void 0;
const concurrency_1 = require("../../Utils/concurrency");
const normalize = (value) => String(value ?? "").trim();
const lower = (value) => normalize(value).toLowerCase();
function asArray(value) {
    if (!value)
        return [];
    return Array.isArray(value) ? value : [value];
}
function readText(value) {
    if (value === null || value === undefined)
        return "";
    if (typeof value === "string" || typeof value === "number") {
        return normalize(value);
    }
    if (typeof value === "object") {
        if (value.value !== undefined)
            return readText(value.value);
        if (value._ !== undefined)
            return readText(value._);
        if (value["#text"] !== undefined)
            return readText(value["#text"]);
        const language = value.language;
        if (Array.isArray(language)) {
            const first = language.find((item) => readText(item));
            return readText(first);
        }
        if (language !== undefined) {
            return readText(language);
        }
    }
    return "";
}
function readNumber(value) {
    const numberValue = Number(readText(value));
    return Number.isFinite(numberValue) ? numberValue : Number(value);
}
function extractFeatureAssociations(product) {
    const rawFeatures = product?.associations?.product_features?.product_feature;
    return asArray(rawFeatures)
        .map((feature) => ({
        id: readNumber(feature?.id),
        id_feature_value: readNumber(feature?.id_feature_value),
    }))
        .filter((feature) => Number.isFinite(feature.id) &&
        Number.isFinite(feature.id_feature_value));
}
function productHasFeatureValue(product, featureId, featureValueId) {
    return extractFeatureAssociations(product).some((feature) => feature.id === featureId &&
        feature.id_feature_value === featureValueId);
}
function productHasManufacturer(product, manufacturerId) {
    if (manufacturerId === undefined) {
        return true;
    }
    const productManufacturerId = readNumber(product.id_manufacturer);
    return productManufacturerId === manufacturerId;
}
function extractValueIdsFromCombination(combination) {
    const rawValues = combination?.associations?.product_option_values?.product_option_value;
    return asArray(rawValues)
        .map((value) => readNumber(value?.id ?? value))
        .filter((id) => Number.isFinite(id));
}
class FeatureValueCombinationStockSyncService {
    productService;
    combinationService;
    productOptionService;
    productOptionValueService;
    sqlRepo;
    ecommerceGateway;
    allowedWarehouses;
    optionValueCache = new Map();
    optionGroupNameCache = new Map();
    tallaGroupName = "talla";
    colorGroupName = "color";
    constructor(productService, combinationService, productOptionService, productOptionValueService, sqlRepo, ecommerceGateway, allowedWarehouses) {
        this.productService = productService;
        this.combinationService = combinationService;
        this.productOptionService = productOptionService;
        this.productOptionValueService = productOptionValueService;
        this.sqlRepo = sqlRepo;
        this.ecommerceGateway = ecommerceGateway;
        this.allowedWarehouses = allowedWarehouses;
    }
    async syncByProductId(options) {
        const productId = Number(options.productId);
        if (!Number.isFinite(productId) || productId <= 0) {
            throw new Error("productId debe ser numérico y mayor que cero.");
        }
        const concurrency = Math.max(1, Number(options.concurrency ?? 3));
        this.configureAttributeNames(options.tallaGroupName ?? "Talla", options.colorGroupName ?? "Color");
        const result = {
            productId,
            combinationsScanned: 0,
            combinationsUpdated: 0,
            skippedWithoutTallaColor: 0,
            errors: 0,
        };
        console.log("🚀 Sync por producto iniciado", {
            productId,
            concurrency,
            dryRun: !!options.dryRun,
        });
        const combinations = (await this.combinationService.getByFilter({
            id_product: productId,
        })) ?? [];
        console.log(`🧩 Producto ${productId}: ${combinations.length} combinaciones encontradas`);
        result.combinationsScanned = combinations.length;
        const jobs = [];
        for (const combination of combinations) {
            const job = await this.createJobFromCombination(productId, combination);
            if (!job) {
                result.skippedWithoutTallaColor++;
                console.warn("⚠️ Combinación omitida sin Talla/Color", {
                    productId,
                    combinationId: readNumber(combination.id),
                });
                continue;
            }
            console.log(`📌 Preparada combinación ${job.combinationId}: ${this.formatJobKey(job)} → stock ${job.quantity}`);
            jobs.push(job);
        }
        console.log("🚚 Jobs generados", {
            jobs: jobs.length,
            dryRun: !!options.dryRun,
        });
        await this.executeJobs(jobs, concurrency, !!options.dryRun, result);
        console.log("🏁 Sync por producto finalizado", result);
        return result;
    }
    async syncByFeatureValue(options) {
        const featureId = Number(options.featureId);
        const featureValueId = Number(options.featureValueId);
        const manufacturerId = options.manufacturerId !== undefined
            ? Number(options.manufacturerId)
            : undefined;
        if (!Number.isFinite(featureId) || featureId <= 0) {
            throw new Error("featureId debe ser numérico y mayor que cero.");
        }
        if (!Number.isFinite(featureValueId) || featureValueId <= 0) {
            throw new Error("featureValueId debe ser numérico y mayor que cero.");
        }
        if (manufacturerId !== undefined &&
            (!Number.isFinite(manufacturerId) || manufacturerId <= 0)) {
            throw new Error("manufacturerId debe ser numérico y mayor que cero.");
        }
        const pageSize = Math.max(10, Number(options.pageSize ?? 250));
        const concurrency = Math.max(1, Number(options.concurrency ?? 3));
        const maxPages = Math.max(0, Number(options.maxPages ?? 0));
        let offset = Math.max(0, Number(options.fromOffset ?? 0));
        let page = 0;
        this.configureAttributeNames(options.tallaGroupName ?? "Talla", options.colorGroupName ?? "Color");
        const result = {
            productsScanned: 0,
            productsMatched: 0,
            combinationsScanned: 0,
            combinationsUpdated: 0,
            skippedWithoutTallaColor: 0,
            errors: 0,
        };
        console.log("🚀 Sync por característica/valor iniciado", {
            featureId,
            featureValueId,
            manufacturerId,
            pageSize,
            concurrency,
            fromOffset: offset,
            maxPages,
            dryRun: !!options.dryRun,
        });
        while (true) {
            if (maxPages && page >= maxPages) {
                console.log("⏹️ Límite de páginas alcanzado", {
                    page,
                    maxPages,
                });
                break;
            }
            console.log("📥 Cargando página de productos", {
                page: page + 1,
                offset,
                pageSize,
            });
            const products = manufacturerId !== undefined
                ? await this.productService.getPageByManufacturer(manufacturerId, offset, pageSize)
                : await this.productService.getPage(offset, pageSize);
            console.log("📦 Productos recibidos", {
                count: products.length,
                offset,
                page: page + 1,
            });
            if (!products.length) {
                break;
            }
            result.productsScanned += products.length;
            const matchedProducts = products.filter((product) => {
                const hasFeatureValue = productHasFeatureValue(product, featureId, featureValueId);
                if (!hasFeatureValue) {
                    return false;
                }
                const hasManufacturer = productHasManufacturer(product, manufacturerId);
                if (manufacturerId !== undefined) {
                    console.log("🏷️ Filtro marca", {
                        productId: readNumber(product.id),
                        productManufacturerId: readNumber(product.id_manufacturer),
                        manufacturerId,
                        match: hasManufacturer,
                    });
                }
                return hasManufacturer;
            });
            console.log("🔎 Productos con característica/valor/marca", {
                featureId,
                featureValueId,
                manufacturerId,
                encontrados: matchedProducts.length,
            });
            result.productsMatched += matchedProducts.length;
            const jobs = [];
            for (const product of matchedProducts) {
                const productId = readNumber(product.id);
                if (!Number.isFinite(productId) || productId <= 0) {
                    console.warn("⚠️ Producto sin ID válido", product);
                    continue;
                }
                console.log(`🔍 Revisando producto ${productId}`);
                const combinations = (await this.combinationService.getByFilter({
                    id_product: productId,
                })) ?? [];
                console.log(`🧩 Producto ${productId}: ${combinations.length} combinaciones encontradas`);
                result.combinationsScanned += combinations.length;
                for (const combination of combinations) {
                    const job = await this.createJobFromCombination(productId, combination);
                    if (!job) {
                        result.skippedWithoutTallaColor++;
                        console.warn("⚠️ Combinación omitida sin Talla/Color", {
                            productId,
                            combinationId: readNumber(combination.id),
                        });
                        continue;
                    }
                    console.log(`📌 Preparada combinación ${job.combinationId}: ${this.formatJobKey(job)} → stock ${job.quantity}`);
                    jobs.push(job);
                }
            }
            console.log("🚚 Enviando actualizaciones de página", {
                jobs: jobs.length,
                dryRun: !!options.dryRun,
            });
            await this.executeJobs(jobs, concurrency, !!options.dryRun, result);
            page++;
            offset += pageSize;
            console.log("📊 Progreso sync feature/value", {
                page,
                offset,
                ...result,
            });
        }
        console.log("🏁 Sync por característica/valor finalizado", result);
        return result;
    }
    configureAttributeNames(tallaGroupName, colorGroupName) {
        this.tallaGroupName = lower(tallaGroupName);
        this.colorGroupName = lower(colorGroupName);
    }
    async createJobFromCombination(productId, combination) {
        const combinationId = readNumber(combination.id);
        if (!Number.isFinite(combinationId) || combinationId <= 0) {
            console.warn("⚠️ Combinación sin ID válido", {
                productId,
                combination,
            });
            return null;
        }
        const ean13 = readText(combination.ean13);
        if (ean13) {
            const quantity = await this.sqlRepo.sumStockByBarcodeAllowedWarehouses(productId, ean13, this.allowedWarehouses);
            const finalQuantity = Number.isFinite(quantity)
                ? Math.max(0, Math.trunc(quantity))
                : 0;
            return {
                productId,
                combinationId,
                ean13,
                talla: "",
                color: "",
                quantity: finalQuantity,
            };
        }
        let talla = null;
        let color = null;
        const valueIds = extractValueIdsFromCombination(combination);
        for (const valueId of valueIds) {
            const info = await this.resolveAttributeValueInfo(valueId);
            if (!info)
                continue;
            const groupName = lower(info.groupName);
            if (groupName === this.tallaGroupName) {
                talla = info.valueName;
            }
            if (groupName === this.colorGroupName) {
                color = info.valueName;
            }
        }
        if (!talla || !color) {
            console.warn("⚠️ No se pudo resolver Talla/Color", {
                productId,
                combinationId,
                valueIds,
                talla,
                color,
            });
            return null;
        }
        const key = {
            productId,
            talla,
            color,
        };
        const quantity = await this.sqlRepo.sumStockAllowedWarehouses(key, this.allowedWarehouses);
        const finalQuantity = Number.isFinite(quantity)
            ? Math.max(0, Math.trunc(quantity))
            : 0;
        return {
            productId,
            combinationId,
            talla,
            color,
            quantity: finalQuantity,
        };
    }
    async executeJobs(jobs, concurrency, dryRun, result) {
        await (0, concurrency_1.runWithConcurrency)(jobs, concurrency, async (job) => {
            try {
                console.log(`${dryRun ? "🧪 DRY-RUN" : "🔄 Actualizando"} producto ${job.productId}, combinación ${job.combinationId}, ${this.formatJobKey(job)}, stock ${job.quantity}`);
                if (!dryRun) {
                    const updated = await this.ecommerceGateway.syncStockByBarcode({
                        productId: job.productId,
                        talla: job.talla,
                        color: job.color,
                        barcode: job.ean13 ?? null,
                        quantity: job.quantity,
                    });
                    if (!updated) {
                        console.warn("⚠️ Stock no sincronizado en ecommerce", {
                            platform: this.ecommerceGateway.platformName,
                            productId: job.productId,
                            combinationId: job.combinationId,
                            ean13: job.ean13,
                            talla: job.talla,
                            color: job.color,
                            quantity: job.quantity,
                        });
                    }
                }
                result.combinationsUpdated++;
                console.log(`✅ ${dryRun ? "Simulado" : "Actualizado"} producto ${job.productId}, combinación ${job.combinationId}`);
            }
            catch (error) {
                result.errors++;
                console.error("❌ Error sincronizando combinación", {
                    productId: job.productId,
                    combinationId: job.combinationId,
                    ean13: job.ean13,
                    talla: job.talla,
                    color: job.color,
                    quantity: job.quantity,
                    error,
                });
            }
        });
    }
    formatJobKey(job) {
        if (job.ean13)
            return `EAN13 ${job.ean13}`;
        return `${job.talla}/${job.color}`;
    }
    async resolveAttributeValueInfo(valueId) {
        if (this.optionValueCache.has(valueId)) {
            return this.optionValueCache.get(valueId) ?? null;
        }
        const value = (await this.productOptionValueService.getById(valueId));
        if (!value) {
            this.optionValueCache.set(valueId, null);
            return null;
        }
        const groupId = readNumber(value.id_attribute_group);
        const valueName = readText(value.name);
        if (!Number.isFinite(groupId) || groupId <= 0 || !valueName) {
            console.warn("⚠️ Valor de atributo inválido", {
                valueId,
                groupId,
                valueName,
                value,
            });
            this.optionValueCache.set(valueId, null);
            return null;
        }
        const groupName = await this.resolveGroupName(groupId);
        if (!groupName) {
            this.optionValueCache.set(valueId, null);
            return null;
        }
        const info = {
            id: valueId,
            groupId,
            groupName,
            valueName,
        };
        this.optionValueCache.set(valueId, info);
        return info;
    }
    async resolveGroupName(groupId) {
        if (this.optionGroupNameCache.has(groupId)) {
            return this.optionGroupNameCache.get(groupId) ?? null;
        }
        let group = null;
        try {
            group = await this.productOptionService.getById(groupId);
        }
        catch (error) {
            console.warn("⚠️ No se pudo obtener grupo por getById", {
                groupId,
                error,
            });
        }
        if (!group) {
            const groups = (await this.productOptionService.getByFilter({
                id: groupId,
            })) ?? [];
            group = groups[0];
        }
        const groupName = readText(group?.name);
        if (!groupName) {
            console.warn("⚠️ No se pudo resolver el nombre del grupo", {
                groupId,
                group,
            });
            this.optionGroupNameCache.set(groupId, null);
            return null;
        }
        this.optionGroupNameCache.set(groupId, groupName);
        return groupName;
    }
}
exports.FeatureValueCombinationStockSyncService = FeatureValueCombinationStockSyncService;
//# sourceMappingURL=FeatureValueCombinationStockSyncService.js.map