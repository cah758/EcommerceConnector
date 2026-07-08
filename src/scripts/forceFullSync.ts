import "dotenv/config";
import sql from "mssql";
import { EcommerceConnector } from "../EcommerceConnector";
import { PrestashopStockGateway } from "../Ecommerce/Prestashop/Gateway/PrestashopStockGateway";
import { ShopifyStockGateway, type ShopifyStockVariant } from "../Ecommerce/Shopify/Gateway/ShopifyStockGateway";
import { runWithConcurrency } from "../Utils/concurrency";
import { createConfiguredEcommerceGateway, readEcommercePlatform } from "./ecommerceGatewayFactory";

const normalize = (s: string) => (s ?? "").trim();

const keyOf = (productId: number, talla: string, color: string) =>
    `${productId}|${normalize(talla)}|${normalize(color)}`;

const barcodeKeyOf = (productId: number, barcode: string) =>
    `${productId}|${normalize(barcode).replace(/\s+/g, "")}`;

function parseCsvList(s: string | undefined): string[] {
    return (s ?? "").split(",").map(x => x.trim()).filter(Boolean);
}

function asArray<T>(v: T | T[] | null | undefined): T[] {
    if (!v) return [];
    return Array.isArray(v) ? v : [v];
}

function extractMultilangName(nameField: any): string {
    if (!nameField) return "";
    if (typeof nameField === "string") return nameField.trim();

    const lang = nameField.language;
    if (Array.isArray(lang)) return String(lang?.[0]?.value ?? "").trim();
    if (lang?.value) return String(lang.value).trim();
    return "";
}

type Job = { productId: number; combinationId: number; qty: number };

type ShopifyFullSyncOptions = {
    allowedWarehouses: string[];
    pageSize: number;
    concurrency: number;
    fromOffset: number;
    maxPages: number;
    stockTable: string;
};

const normalizeBarcode = (s: string | null | undefined) => String(s ?? "").trim().replace(/\s+/g, "");

async function sumStockByBarcode(
    pool: sql.ConnectionPool,
    stockTable: string,
    barcode: string,
    allowedWarehouses: Array<string | number>
): Promise<number> {
    if (!allowedWarehouses.length) return 0;

    const normalizedBarcode = normalizeBarcode(barcode);
    if (!normalizedBarcode) return 0;

    const request = pool.request();
    request.input("barcode", sql.VarChar(50), normalizedBarcode);

    const warehouseParams: string[] = [];
    allowedWarehouses.forEach((warehouse, index) => {
        const paramName = `w${index}`;
        warehouseParams.push(`@${paramName}`);
        request.input(paramName, sql.VarChar(50), warehouse);
    });

    const result = await request.query(`
        SELECT COALESCE(SUM(s.STOCK), 0) AS stockTotal
        FROM ${stockTable} s
        WHERE s.CODALMACEN IN (${warehouseParams.join(",")})
          AND s.STOCK > 0
          AND EXISTS (
              SELECT 1
              FROM dbo.ARTICULOSLIN al
              WHERE al.CODARTICULO = s.CODARTICULO
                AND al.TALLA = s.TALLA
                AND al.COLOR = s.COLOR
                AND REPLACE(NULLIF(LTRIM(RTRIM(al.CODBARRAS2)), ''), ' ', '') = @barcode
          )
    `);

    const value = Number(result.recordset?.[0]?.stockTotal ?? 0);
    return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

async function runShopifyFullSync(
    pool: sql.ConnectionPool,
    gateway: ShopifyStockGateway,
    options: ShopifyFullSyncOptions
): Promise<void> {
    const pageSize = Math.max(1, Math.min(250, options.pageSize || 250));
    const concurrency = Math.max(1, options.concurrency || 5);
    const fromOffset = Math.max(0, options.fromOffset || 0);
    const maxPages = Math.max(0, options.maxPages || 0);

    let cursor: string | null = null;
    let page = 0;
    let fetched = 0;
    let processed = 0;
    let updated = 0;
    let skippedNoBarcode = 0;
    let skippedNoInventoryItem = 0;
    let errors = 0;

    console.log(`🚀 Arrancando forceFullSync Shopify: pageSize=${pageSize} concurrency=${concurrency} offsetInicial=${fromOffset}`);

    while (true) {
        if (maxPages && page >= maxPages) break;

        const variantPage = await gateway.listVariantsPage(pageSize, cursor);
        const variants = variantPage.variants ?? [];
        if (!variants.length) break;

        const pageStart = fetched;
        fetched += variants.length;

        const runnableVariants = variants.filter((_, index) => pageStart + index >= fromOffset);

        await runWithConcurrency(runnableVariants, concurrency, async (variant: ShopifyStockVariant) => {
            const barcode = normalizeBarcode(variant.barcode);
            processed++;

            if (!barcode) {
                skippedNoBarcode++;
                return;
            }

            if (!variant.inventoryItem?.id) {
                skippedNoInventoryItem++;
                return;
            }

            try {
                const quantity = await sumStockByBarcode(pool, options.stockTable, barcode, options.allowedWarehouses);
                const ok = await gateway.syncStockForVariant(variant, quantity);
                if (ok) updated++;
                else skippedNoInventoryItem++;
            } catch (error) {
                errors++;
                console.error("❌ Error actualizando variante Shopify", {
                    barcode,
                    variantId: variant.id,
                    productId: variant.product?.legacyResourceId,
                    displayName: variant.displayName,
                    error,
                });
            }
        });

        page++;
        cursor = variantPage.pageInfo.endCursor;

        console.log("📊 Progreso Shopify", {
            page,
            fetched,
            processed,
            updated,
            skippedNoBarcode,
            skippedNoInventoryItem,
            errors,
        });

        if (!variantPage.pageInfo.hasNextPage) break;
        await new Promise(r => setTimeout(r, 50));
    }

    console.log("🏁 FIN forceFullSync Shopify", {
        fetched,
        processed,
        updated,
        skippedNoBarcode,
        skippedNoInventoryItem,
        errors,
    });
}

async function main() {
    const {
        // SQL Server
        SQL_HOST = "192.168.0.19",
        SQL_PORT = "1433",
        SQL_DB = "TIENDASDROP_2022",
        SQL_USER = "tiendas",
        SQL_PASSWORD = "hs25w37i",
        SQL_ENCRYPT = "false",
        SQL_TRUST_CERT = "true",

        // PrestaShop
        PRESTASHOP_BASE_URL = "https://thesouthwear.com/api",
        PRESTASHOP_API_KEY = "UW8W7WCXK6PAW2AEFSERLNU1KJKTBPG2",
        PRESTASHOP_SHOP_PASSWORD = "",

        // almacenes permitidos
        ALLOWED_WAREHOUSES = "A,A1,A2,A3,A4,A5,A6,A7,A8,A9",
        STOCK_TABLE = "dbo.STOCKS",

        // rendimiento
        PAGE_SIZE = "500",
        CONCURRENCY = "5",

        // reanudar / limitar
        FROM_OFFSET = "0",
        MAX_PAGES = "0",
    } = process.env;

    const allowedWarehouses = parseCsvList(ALLOWED_WAREHOUSES);
    const ecommercePlatform = readEcommercePlatform();
    if (!allowedWarehouses.length) throw new Error("ALLOWED_WAREHOUSES vacío (ej: 1,2,3)");
    if (ecommercePlatform === "prestashop" && (!PRESTASHOP_BASE_URL || !PRESTASHOP_API_KEY)) throw new Error("Faltan PRESTASHOP_BASE_URL o PRESTASHOP_API_KEY");

    const pageSize = Math.max(50, Number(PAGE_SIZE) || 500);
    const concurrency = Math.max(1, Number(CONCURRENCY) || 5);
    let offset = Math.max(0, Number(FROM_OFFSET) || 0);
    const maxPages = Number(MAX_PAGES) || 0;

    // 1) SQL connect
    const pool = await sql.connect({
        server: SQL_HOST,
        port: Number(SQL_PORT),
        user: SQL_USER,
        password: SQL_PASSWORD,
        database: SQL_DB,
        options: {
            encrypt: String(SQL_ENCRYPT).toLowerCase() === "true",
            trustServerCertificate: String(SQL_TRUST_CERT).toLowerCase() === "true",
        },
    });
    console.log("✅ Conectado a SQL Server");

    if (ecommercePlatform === "shopify") {
        const { gateway } = createConfiguredEcommerceGateway();
        await runShopifyFullSync(pool, gateway as ShopifyStockGateway, {
            allowedWarehouses,
            pageSize,
            concurrency,
            fromOffset: offset,
            maxPages,
            stockTable: STOCK_TABLE,
        });
        await pool.close();
        return;
    }

    // 2) PrestaShop API
    const ecommerce = new EcommerceConnector("prestashop", PRESTASHOP_BASE_URL, PRESTASHOP_API_KEY, PRESTASHOP_SHOP_PASSWORD);
    const prestashop: any = ecommerce.getEcommerceApi();

    // 3) Gateway
    const gateway = new PrestashopStockGateway(
        prestashop.combinations,
        prestashop.stocks,
        prestashop.productOptions,
        prestashop.productValues
    );

    // 4) Resolver IDs de grupos Talla/Color solo como fallback.
    //    El camino principal ahora es EAN13/CODBARRAS2.
    const valueMap = new Map<number, { groupId: number; name: string }>();
    let tallaGroupId: number | null = null;
    let colorGroupId: number | null = null;

    try {
        const optAll = await prestashop.productOptions.getAll();
        const optionsArr = asArray(optAll).filter(Boolean);

        for (const opt of optionsArr) {
            if (!opt) continue;
            const rawId = (opt as any).id;
            if (rawId === undefined || rawId === null) continue;

            const id = Number(rawId);
            const name = extractMultilangName((opt as any).name).toLowerCase();

            if (!Number.isFinite(id) || !name) continue;
            if (name === "talla") tallaGroupId = id;
            if (name === "color") colorGroupId = id;
        }

        if (tallaGroupId && colorGroupId) {
            const valAll = await prestashop.productValues.getAll();
            const valuesArr = asArray(valAll).filter(Boolean);

            for (const v of valuesArr) {
                if (!v) continue;

                const rawId = (v as any).id;
                const rawGroupId = (v as any).id_attribute_group;
                if (rawId === undefined || rawId === null) continue;
                if (rawGroupId === undefined || rawGroupId === null) continue;

                const id = Number(rawId);
                const groupId = Number(rawGroupId);
                if (!Number.isFinite(id) || !Number.isFinite(groupId)) continue;

                if (groupId !== tallaGroupId && groupId !== colorGroupId) continue;

                const name = extractMultilangName((v as any).name);
                if (!name) continue;

                valueMap.set(id, { groupId, name });
            }

            console.log(`✅ Fallback Talla/Color disponible: ${valueMap.size} valores`);
        } else {
            console.warn("⚠️ Fallback Talla/Color no disponible: no se resolvieron ambos grupos");
        }
    } catch (error) {
        console.warn("⚠️ Fallback Talla/Color desactivado por error resolviendo atributos", error);
    }

    // 6) Precargar STOCK SQL agrupado
    const req = pool.request();
    const inParams: string[] = [];
    allowedWarehouses.forEach((w, i) => {
        const p = `w${i}`;
        inParams.push(`@${p}`);
        req.input(p, sql.VarChar(50), w);
    });

    const sqlQuery = `
        SELECT
            s.CODARTICULO AS productId,
            s.TALLA AS talla,
            s.COLOR AS color,
            NULLIF(LTRIM(RTRIM(al.CODBARRAS2)), '') AS barcode,
            COALESCE(SUM(s.STOCK),0) AS stockTotal
        FROM dbo.STOCKS s
        LEFT JOIN (
            SELECT DISTINCT
                CODARTICULO,
                TALLA,
                COLOR,
                NULLIF(LTRIM(RTRIM(CODBARRAS2)), '') AS CODBARRAS2
            FROM dbo.ARTICULOSLIN
            WHERE NULLIF(LTRIM(RTRIM(CODBARRAS2)), '') IS NOT NULL
        ) al
          ON al.CODARTICULO = s.CODARTICULO
         AND al.TALLA = s.TALLA
         AND al.COLOR = s.COLOR
        WHERE s.STOCK > 0
          AND s.CODALMACEN IN (${inParams.join(",")})
        GROUP BY s.CODARTICULO, s.TALLA, s.COLOR, NULLIF(LTRIM(RTRIM(al.CODBARRAS2)), '')
    `;

    const rs = await req.query(sqlQuery);
    const stockMap = new Map<string, number>();
    const stockByBarcodeMap = new Map<string, number>();

    for (const row of rs.recordset ?? []) {
        const productId = Number((row as any).productId);
        const talla = String((row as any).talla ?? "").trim();
        const color = String((row as any).color ?? "").trim();
        const barcode = String((row as any).barcode ?? "").trim();
        const qty = Number((row as any).stockTotal ?? 0);
        const safeQty = Number.isFinite(qty) ? qty : 0;

        if (!Number.isFinite(productId)) continue;
        if (talla && color) stockMap.set(keyOf(productId, talla, color), safeQty);
        if (barcode) stockByBarcodeMap.set(barcodeKeyOf(productId, barcode), safeQty);
    }

    console.log(`✅ stockMap cargado: ${stockMap.size} claves (CODARTICULO+TALLA+COLOR)`);
    console.log(`✅ stockByBarcodeMap cargado: ${stockByBarcodeMap.size} claves (CODARTICULO+CODBARRAS2)`);

    // 7) Paginación combinaciones + updates
    let processed = 0;
    let updated = 0;
    let skippedNoKey = 0;
    let errors = 0;
    let page = 0;

    console.log(`🚀 Arrancando sync masivo: pageSize=${pageSize} concurrency=${concurrency} offsetInicial=${offset}`);

    while (true) {
        if (maxPages && page >= maxPages) break;

        const combs = await prestashop.combinations.getByFilter(
            {},
            { limit: `${offset},${pageSize}`, sort: "id_ASC", display: "full" }
        );

        const arr = asArray(combs).filter(Boolean);
        if (!arr.length) break;

        const jobs: Job[] = [];

        for (const comb of arr) {
            if (!comb) continue;

            const combinationId = Number((comb as any).id);
            const productId = Number((comb as any).id_product);
            if (!Number.isFinite(combinationId) || !Number.isFinite(productId)) continue;

            const pov = (comb as any).associations?.product_option_values?.product_option_value;
            const valueIds: number[] = Array.isArray(pov)
                ? pov.map((x: any) => Number(x?.id)).filter((n: any) => Number.isFinite(n))
                : pov?.id
                    ? [Number(pov.id)].filter((n: any) => Number.isFinite(n))
                    : [];

            let tallaText: string | null = null;
            let colorText: string | null = null;

            for (const vid of valueIds) {
                const info = valueMap.get(vid);
                if (!info) continue;
                if (info.groupId === tallaGroupId) tallaText = info.name;
                if (info.groupId === colorGroupId) colorText = info.name;
            }

            const ean13 = String((comb as any).ean13 ?? "").trim();

            if (!ean13 && (!tallaText || !colorText)) {
                skippedNoKey++;
                processed++;
                continue;
            }

            const qty = ean13
                ? stockByBarcodeMap.get(barcodeKeyOf(productId, ean13)) ?? 0
                : stockMap.get(keyOf(productId, tallaText!, colorText!)) ?? 0;

            jobs.push({ productId, combinationId, qty });
            processed++;
        }

        await runWithConcurrency(jobs, concurrency, async (job) => {
            try {
                await gateway.updateCombinationStock(job.productId, job.combinationId, job.qty);
                updated++;
            } catch {
                errors++;
            }
        });

        page++;
        offset += pageSize;

        console.log("📊 Progreso", { page, offset, processed, updated, skippedNoKey, errors });
        await new Promise(r => setTimeout(r, 50));
    }

    console.log("🏁 FIN forceFullSync", { processed, updated, skippedNoKey, errors });
    await pool.close();
}

main().catch((e) => {
    console.error("❌ forceFullSync fatal:", e);
    process.exit(1);
});
