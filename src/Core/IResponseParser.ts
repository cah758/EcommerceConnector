export interface IResponseParser {
    parseResponse(data: string): Promise<any>;
    formatRequest(data: any, entityName?: string): string;
}
