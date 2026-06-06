import { toXml, fromXml } from '../Utils/XmlParser';
import { IResponseParser } from './IResponseParser';

export class XmlParserAdapter implements IResponseParser {
    async parseResponse(data: string): Promise<any> {
        return fromXml(data);
    }
    formatRequest(data: any, entityName?: string): string {
        // Para PrestaShop usamos "prestashop" como root y se espera que entityName defina la entidad.
        return toXml(data, 'prestashop', entityName!);
    }
}
