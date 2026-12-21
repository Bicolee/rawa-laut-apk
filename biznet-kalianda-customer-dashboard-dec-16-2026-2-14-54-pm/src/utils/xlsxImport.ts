import readXlsxFile from 'read-excel-file/browser';
import { parseMetabaseMatrix, type ParsedMetabaseData } from './metabaseSync';

export interface ParsedXlsxSheet {
  name: string;
  parsed: ParsedMetabaseData;
}

export async function parseMetabaseXlsxFile(file: File): Promise<ParsedXlsxSheet[]> {
  const sheets = await readXlsxFile(file, {
    trim: true,
    parseNumber: (raw) => raw,
  });

  return sheets.map((s) => ({
    name: s.sheet,
    parsed: parseMetabaseMatrix(s.data, 'xlsx'),
  }));
}
