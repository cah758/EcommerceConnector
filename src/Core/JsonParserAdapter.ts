import { IResponseParser } from './IResponseParser';

export class JsonParserAdapter implements IResponseParser {
    async parseResponse(data: string): Promise<any> {
        try {
            return JSON.parse(data);
        } catch (e) {
            // Si ya es objeto o falla el parse, se retorna lo que se tenga
            return data;
        }
    }
    formatRequest(data: any): string {
        return JSON.stringify(data);
    }
}
