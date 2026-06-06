import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { IResponseParser } from './IResponseParser';
import * as console from "node:console";

export class ApiService {
    private client: AxiosInstance;
    private responseParser: IResponseParser;

    public constructor(
        baseURL: string,
        credentials: { username: string; password: string },
        responseParser: IResponseParser,
        contentType: string,
        accept: string
    ) {
        const encodedKey = Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64');
        this.responseParser = responseParser;

        this.client = axios.create({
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

    private toSingular(entityName: string): string {
        if (!entityName) return entityName;
        if (entityName.endsWith("ies")) return entityName.slice(0, -3) + "y";
        if (entityName.endsWith("s")) return entityName.slice(0, -1);
        return entityName;
    }

    // ------------------------
    // HTTP Methods
    // ------------------------

    public async get(endpoint: string, params?: any): Promise<any> {
        try {
            const response: AxiosResponse = await this.client.get(endpoint, { params });
            return await this.responseParser.parseResponse(response.data);
        } catch (error) {
            this.handleError(error);
        }
    }

    public async post(entityName: string, data: any): Promise<any> {
        try {
            const formattedData = this.responseParser.formatRequest(data, entityName);
            const response: AxiosResponse = await this.client.post(`/${entityName}`, formattedData);
            return await this.responseParser.parseResponse(response.data);
        } catch (error) {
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
    public async put(entityName: string, id: number, data: any): Promise<any> {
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

            const response: AxiosResponse = await this.client.put(`/${entityName}/${id}`, formattedData);
            return await this.responseParser.parseResponse(response.data);
        } catch (error) {
            this.handleError(error);
        }
    }

    public async delete(endpoint: string): Promise<boolean> {
        try {
            await this.client.delete(endpoint);
            return true;
        } catch (error: any) {
            if (error.response?.status === 404 || error.response?.status === 500) {
                console.warn(`⚠️ DELETE en ${endpoint}: El recurso ya no existía.`);
                return false;
            }
            console.error(`[ERROR]: Error al realizar DELETE en ${endpoint}`, error.message);
            throw error;
        }
    }

    private handleError(error: any): void {
        if (error.response) {
            console.error('Error en la respuesta de la API:');
            console.error('Estado:', error.response.status);
            console.error('Datos:', error.response.data);
        } else if (error.request) {
            console.error('Error en la solicitud, sin respuesta.');
        } else {
            console.error('Error desconocido:', error.message);
        }
        throw new Error(`Error en la solicitud: ${error.message}`);
    }
}
