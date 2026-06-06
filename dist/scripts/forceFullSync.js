"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const mssql_1 = __importDefault(require("mssql"));
const EcommerceConnector_1 = require("../EcommerceConnector");
const PrestashopStockGateway_1 = require("../Ecommerce/Prestashop/Gateway/PrestashopStockGateway");
const concurrency_1 = require("../Utils/concurrency");
const normalize = (s) => (s ?? "").trim();
const keyOf = (productId, talla, color) => `${productId}|${normalize(talla)}|${normalize(color)}`;
function parseCsvList(s) {
    return (s ?? "").split(",").map(x => x.trim()).filter(Boolean);
}
function asArray(v) {
    if (!v)
        return [];
    return Array.isArray(v) ? v : [v];
}
function extractMultilangName(nameField) {
    if (!nameField)
        return "";
    if (typeof nameField === "string")
        return nameField.trim();
    const lang = nameField.language;
    if (Array.isArray(lang))
        return String(lang?.[0]?.value ?? "").trim();
    if (lang?.value)
        return String(lang.value).trim();
    return "";
}
async function main() {
    const { 
    // SQL Server
    SQL_HOST = "192.168.0.19", SQL_PORT = "1433", SQL_DB = "TIENDASDROP_2022", SQL_USER = "tiendas", SQL_PASSWORD = "hs25w37i", SQL_ENCRYPT = "false", SQL_TRUST_CERT = "true", 
    // PrestaShop
    PRESTASHOP_BASE_URL = "https://thesouthwear.com/api", PRESTASHOP_API_KEY = "UW8W7WCXK6PAW2AEFSERLNU1KJKTBPG2", PRESTASHOP_SHOP_PASSWORD = "", 
    // almacenes permitidos
    ALLOWED_WAREHOUSES = "A,A1,A2,A3,A4,A5,A6,A7,A8,A9", 
    // rendimiento
    PAGE_SIZE = "500", CONCURRENCY = "5", 
    // reanudar / limitar
    FROM_OFFSET = "0", MAX_PAGES = "0", } = process.env;
    const allowedWarehouses = parseCsvList(ALLOWED_WAREHOUSES);
    if (!allowedWarehouses.length)
        throw new Error("ALLOWED_WAREHOUSES vacío (ej: 1,2,3)");
    if (!PRESTASHOP_BASE_URL || !PRESTASHOP_API_KEY)
        throw new Error("Faltan PRESTASHOP_BASE_URL o PRESTASHOP_API_KEY");
    const pageSize = Math.max(50, Number(PAGE_SIZE) || 500);
    const concurrency = Math.max(1, Number(CONCURRENCY) || 5);
    let offset = Math.max(0, Number(FROM_OFFSET) || 0);
    const maxPages = Number(MAX_PAGES) || 0;
    // 1) SQL connect
    const pool = await mssql_1.default.connect({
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
    // 2) PrestaShop API
    const ecommerce = new EcommerceConnector_1.EcommerceConnector("prestashop", PRESTASHOP_BASE_URL, PRESTASHOP_API_KEY, PRESTASHOP_SHOP_PASSWORD);
    const prestashop = ecommerce.getEcommerceApi();
    // 3) Gateway
    const gateway = new PrestashopStockGateway_1.PrestashopStockGateway(prestashop.combinations, prestashop.stocks, prestashop.productOptions, prestashop.productValues);
    // 4) Resolver IDs de grupos Talla/Color (robusto)
    const optAll = await prestashop.productOptions.getAll();
    const optionsArr = asArray(optAll).filter(Boolean);
    if (optionsArr.length === 0) {
        console.error("❌ productOptions.getAll() devolvió vacío. Revisa acceso a /product_options");
        process.exit(1);
    }
    let tallaGroupId = null;
    let colorGroupId = null;
    for (const opt of optionsArr) {
        if (!opt)
            continue;
        const rawId = opt.id;
        if (rawId === undefined || rawId === null)
            continue;
        const id = Number(rawId);
        const name = extractMultilangName(opt.name).toLowerCase();
        if (!Number.isFinite(id) || !name)
            continue;
        if (name === "talla")
            tallaGroupId = id;
        if (name === "color")
            colorGroupId = id;
    }
    if (!tallaGroupId || !colorGroupId) {
        console.error("❌ No pude resolver grupos Talla/Color. Nombres disponibles (debug):");
        console.log(optionsArr.slice(0, 30).map(o => ({
            id: o?.id,
            name: extractMultilangName(o?.name),
        })));
        throw new Error(`No pude resolver grupos. tallaGroupId=${tallaGroupId} colorGroupId=${colorGroupId}`);
    }
    console.log("✅ Grupos:", { tallaGroupId, colorGroupId });
    // 5) Precargar valores SOLO talla/color
    const valAll = await prestashop.productValues.getAll();
    const valuesArr = asArray(valAll).filter(Boolean);
    const valueMap = new Map();
    for (const v of valuesArr) {
        if (!v)
            continue;
        const rawId = v.id;
        const rawGroupId = v.id_attribute_group;
        if (rawId === undefined || rawId === null)
            continue;
        if (rawGroupId === undefined || rawGroupId === null)
            continue;
        const id = Number(rawId);
        const groupId = Number(rawGroupId);
        if (!Number.isFinite(id) || !Number.isFinite(groupId))
            continue;
        if (groupId !== tallaGroupId && groupId !== colorGroupId)
            continue;
        const name = extractMultilangName(v.name);
        if (!name)
            continue;
        valueMap.set(id, { groupId, name });
    }
    console.log(`✅ valueMap cargado: ${valueMap.size} valores (talla/color)`);
    // 6) Precargar STOCK SQL agrupado
    const req = pool.request();
    const inParams = [];
    allowedWarehouses.forEach((w, i) => {
        const p = `w${i}`;
        inParams.push(`@${p}`);
        req.input(p, mssql_1.default.VarChar(50), w);
    });
    const sqlQuery = `
        SELECT
            CODARTICULO AS productId,
            TALLA AS talla,
            COLOR AS color,
            COALESCE(SUM(STOCK),0) AS stockTotal
        FROM dbo.STOCKS
        WHERE STOCK > 0
          AND CODALMACEN IN (${inParams.join(",")})
        GROUP BY CODARTICULO, TALLA, COLOR
    `;
    const rs = await req.query(sqlQuery);
    const stockMap = new Map();
    for (const row of rs.recordset ?? []) {
        const productId = Number(row.productId);
        const talla = String(row.talla ?? "").trim();
        const color = String(row.color ?? "").trim();
        const qty = Number(row.stockTotal ?? 0);
        if (!Number.isFinite(productId) || !talla || !color)
            continue;
        stockMap.set(keyOf(productId, talla, color), Number.isFinite(qty) ? qty : 0);
    }
    console.log(`✅ stockMap cargado: ${stockMap.size} claves (CODARTICULO+TALLA+COLOR)`);
    // 7) Paginación combinaciones + updates
    let processed = 0;
    let updated = 0;
    let skippedNoKey = 0;
    let errors = 0;
    let page = 0;
    console.log(`🚀 Arrancando sync masivo: pageSize=${pageSize} concurrency=${concurrency} offsetInicial=${offset}`);
    while (true) {
        if (maxPages && page >= maxPages)
            break;
        const combs = await prestashop.combinations.getByFilter({}, { limit: `${offset},${pageSize}`, sort: "id_ASC", display: "full" });
        const arr = asArray(combs).filter(Boolean);
        if (!arr.length)
            break;
        const jobs = [];
        for (const comb of arr) {
            if (!comb)
                continue;
            const combinationId = Number(comb.id);
            const productId = Number(comb.id_product);
            if (!Number.isFinite(combinationId) || !Number.isFinite(productId))
                continue;
            const pov = comb.associations?.product_option_values?.product_option_value;
            const valueIds = Array.isArray(pov)
                ? pov.map((x) => Number(x?.id)).filter((n) => Number.isFinite(n))
                : pov?.id
                    ? [Number(pov.id)].filter((n) => Number.isFinite(n))
                    : [];
            let tallaText = null;
            let colorText = null;
            for (const vid of valueIds) {
                const info = valueMap.get(vid);
                if (!info)
                    continue;
                if (info.groupId === tallaGroupId)
                    tallaText = info.name;
                if (info.groupId === colorGroupId)
                    colorText = info.name;
            }
            if (!tallaText || !colorText) {
                skippedNoKey++;
                processed++;
                continue;
            }
            const qty = stockMap.get(keyOf(productId, tallaText, colorText)) ?? 0;
            jobs.push({ productId, combinationId, qty });
            processed++;
        }
        await (0, concurrency_1.runWithConcurrency)(jobs, concurrency, async (job) => {
            try {
                await gateway.updateCombinationStock(job.productId, job.combinationId, job.qty);
                updated++;
            }
            catch {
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
//# sourceMappingURL=forceFullSync.js.map