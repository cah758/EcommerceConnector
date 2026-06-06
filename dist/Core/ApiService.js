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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiService = void 0;
const axios_1 = __importDefault(require("axios"));
const console = __importStar(require("node:console"));
class ApiService {
    client;
    responseParser;
    constructor(baseURL, credentials, responseParser, contentType, accept) {
        const encodedKey = Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64');
        this.responseParser = responseParser;
        this.client = axios_1.default.create({
            baseURL,
            headers: {
                'Authorization': `Basic ${encodedKey}`,
                'Content-Type': contentType,
                'Accept': accept
            },
        });
    }
    // ------------------------
    // Helpers
    // ------------------------
    toSingular(entityName) {
        if (!entityName)
            return entityName;
        if (entityName.endsWith("ies"))
            return entityName.slice(0, -3) + "y";
        if (entityName.endsWith("s"))
            return entityName.slice(0, -1);
        return entityName;
    }
    // ------------------------
    // HTTP Methods
    // ------------------------
    async get(endpoint, params) {
        try {
            const response = await this.client.get(endpoint, { params });
            return await this.responseParser.parseResponse(response.data);
        }
        catch (error) {
            this.handleError(error);
        }
    }
    async post(entityName, data) {
        try {
            const formattedData = this.responseParser.formatRequest(data, entityName);
            const response = await this.client.post(`/${entityName}`, formattedData);
            return await this.responseParser.parseResponse(response.data);
        }
        catch (error) {
            this.handleError(error);
        }
    }
    /**
     * PUT PrestaShop:
     * - URL va en plural: /stock_availables/{id}
     * - Body debe ir en singular: <stock_available>...</stock_available>
     * - NO debe haber doble wrapper
     * - <id> debe ir dentro del body (nivel correcto)
     */
    async put(entityName, id, data) {
        try {
            const singular = this.toSingular(entityName);
            // 1) extraer el "inner" (evitar doble wrapper)
            //    - si viene { stock_available: {...} } => inner = {...}
            //    - si viene plano => inner = data
            const inner = (data && typeof data === "object" && data[singular])
                ? data[singular]
                : data;
            // 2) forzar id dentro del inner
            const innerWithId = {
                ...(inner ?? {}),
                id: (inner?.id ?? String(id)),
            };
            // 3) formatear con el singular (parser creará UNA sola etiqueta <stock_available>)
            const formattedData = this.responseParser.formatRequest(innerWithId, singular);
            console.log("🧪 [DEBUG] PUT entity:", entityName, "bodyRoot:", singular, "id:", id);
            console.log("🧪 [DEBUG] PUT formattedData:\n", formattedData);
            const response = await this.client.put(`/${entityName}/${id}`, formattedData);
            return await this.responseParser.parseResponse(response.data);
        }
        catch (error) {
            this.handleError(error);
        }
    }
    async delete(endpoint) {
        try {
            await this.client.delete(endpoint);
            return true;
        }
        catch (error) {
            if (error.response?.status === 404 || error.response?.status === 500) {
                console.warn(`⚠️ DELETE en ${endpoint}: El recurso ya no existía.`);
                return false;
            }
            console.error(`[ERROR]: Error al realizar DELETE en ${endpoint}`, error.message);
            throw error;
        }
    }
    handleError(error) {
        if (error.response) {
            console.error('Error en la respuesta de la API:');
            console.error('Estado:', error.response.status);
            console.error('Datos:', error.response.data);
        }
        else if (error.request) {
            console.error('Error en la solicitud, sin respuesta.');
        }
        else {
            console.error('Error desconocido:', error.message);
        }
        throw new Error(`Error en la solicitud: ${error.message}`);
    }
}
exports.ApiService = ApiService;
//# sourceMappingURL=ApiService.js.map