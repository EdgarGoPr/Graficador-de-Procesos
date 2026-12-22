/**
 * Constructor minimalista de paquetes OOXML (.docx / ECMA-376) en TypeScript puro.
 * Genera un archivo ZIP válido (método STORE) compatible con Microsoft Word,
 * LibreOffice Writer, Google Docs y `mammoth` sin dependencias externas.
 */

export interface DocxZipEntryInput {
  path: string;
  data: Uint8Array;
}

export interface DocxImageEntry {
  relId: string;
  fileName: string;
  pngBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const utf8Encoder = new TextEncoder();

export function encodeUtf8(text: string): Uint8Array {
  return utf8Encoder.encode(text);
}

export function escapeDocxXml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildZipArchive(entries: DocxZipEntryInput[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encodeUtf8(entry.path);
    const data = entry.data;
    const sum = crc32(data);

    // Local File Header (30 bytes + nameLen)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression 0 = STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, sum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central Directory Header (46 bytes + nameLen)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, sum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const archive = new Uint8Array(totalLen);
  let ptr = 0;
  for (const part of localParts) {
    archive.set(part, ptr);
    ptr += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, ptr);
    ptr += part.length;
  }
  archive.set(eocd, ptr);
  return archive;
}

export function decodeBase64ToBytes(dataUrlOrBase64: string): Uint8Array {
  const b64 = dataUrlOrBase64.includes(',') ? dataUrlOrBase64.split(',')[1] : dataUrlOrBase64;
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Extrae ancho y alto reales desde el chunk IHDR de un PNG (bytes 16..23). */
export function readPngDimensions(pngBytes: Uint8Array): { width: number; height: number } {
  if (pngBytes.length >= 24 && pngBytes[12] === 73 && pngBytes[13] === 72 && pngBytes[14] === 68 && pngBytes[15] === 82) {
    const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) return { width, height };
  }
  return { width: 1200, height: 600 };
}

export function buildDocxContentTypesXml(hasImages: boolean): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${hasImages ? '<Default Extension="png" ContentType="image/png"/>' : ''}
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;
}

export function buildDocxRootRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
}

export function buildDocxDocumentRelsXml(images: DocxImageEntry[]): string {
  const imageRels = images
    .map(
      (img) =>
        `  <Relationship Id="${escapeDocxXml(img.relId)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${escapeDocxXml(img.fileName)}"/>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
${imageRels}
</Relationships>`;
}

export function buildDocxStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="21"/>
        <w:color w:val="1E293B"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:spacing w:after="100" w:line="260" w:lineRule="auto"/></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:keepNext/><w:spacing w:before="200" w:after="100"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="0F172A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="25"/><w:color w:val="0284C7"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:keepNext/><w:spacing w:before="140" w:after="60"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="4338CA"/></w:rPr>
  </w:style>
</w:styles>`;
}

export function wParagraph(
  text: string,
  options: { styleId?: string; bold?: boolean; italic?: boolean; sizeHalfPt?: number; color?: string; align?: 'left' | 'center' | 'right' } = {}
): string {
  const pStyle = options.styleId ? `<w:pStyle w:val="${escapeDocxXml(options.styleId)}"/>` : '';
  const pAlign = options.align ? `<w:jc w:val="${options.align}"/>` : '';
  const pPr = pStyle || pAlign ? `<w:pPr>${pStyle}${pAlign}</w:pPr>` : '';

  const rPrParts: string[] = [];
  if (options.bold) rPrParts.push('<w:b/>');
  if (options.italic) rPrParts.push('<w:i/>');
  if (options.sizeHalfPt) rPrParts.push(`<w:sz w:val="${options.sizeHalfPt}"/>`);
  if (options.color) rPrParts.push(`<w:color w:val="${options.color}"/>`);
  const rPr = rPrParts.length > 0 ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';

  const lines = String(text || '').split(/\r?\n/);
  const runs = lines
    .map((line, idx) => {
      const br = idx > 0 ? '<w:br/>' : '';
      return `<w:r>${rPr}${br}<w:t xml:space="preserve">${escapeDocxXml(line)}</w:t></w:r>`;
    })
    .join('');

  return `<w:p>${pPr}${runs}</w:p>`;
}

export function wImageParagraph(image: DocxImageEntry, docPrId: number, maxWidthInches = 6.3, maxHeightInches = 4.6): string {
  const emuPerInch = 914400;
  const maxW = maxWidthInches * emuPerInch;
  const maxH = maxHeightInches * emuPerInch;
  const ratio = Math.min(maxW / Math.max(image.widthPx, 1), maxH / Math.max(image.heightPx, 1));
  const cx = Math.max(100000, Math.round(image.widthPx * ratio));
  const cy = Math.max(100000, Math.round(image.heightPx * ratio));

  return `<w:p>
  <w:pPr><w:jc w:val="center"/><w:spacing w:before="80" w:after="120"/></w:pPr>
  <w:r>
    <w:drawing>
      <wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
        <wp:extent cx="${cx}" cy="${cy}"/>
        <wp:docPr id="${docPrId}" name="${escapeDocxXml(image.fileName)}"/>
        <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
            <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
              <pic:nvPicPr>
                <pic:cNvPr id="${docPrId}" name="${escapeDocxXml(image.fileName)}"/>
                <pic:cNvPicPr/>
              </pic:nvPicPr>
              <pic:blipFill>
                <a:blip r:embed="${escapeDocxXml(image.relId)}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
                <a:stretch><a:fillRect/></a:stretch>
              </pic:blipFill>
              <pic:spPr>
                <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
                <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
              </pic:spPr>
            </pic:pic>
          </a:graphicData>
        </a:graphic>
      </wp:inline>
    </w:drawing>
  </w:r>
</w:p>`;
}

export function wTable(
  headers: string[],
  rows: string[][],
  columnWidthsTwips?: number[]
): string {
  const totalTwips = 9360; // ~16.5 cm útiles en A4 con márgenes estándar
  const widths =
    columnWidthsTwips && columnWidthsTwips.length === headers.length
      ? columnWidthsTwips
      : headers.map(() => Math.floor(totalTwips / Math.max(headers.length, 1)));

  const gridCols = widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('');

  const renderCell = (text: string, widthTwips: number, isHeader: boolean) => {
    const shd = isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/>' : '';
    return `<w:tc>
      <w:tcPr>
        <w:tcW w:w="${widthTwips}" w:type="dxa"/>
        ${shd}
        <w:tcMar><w:top w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar>
      </w:tcPr>
      ${wParagraph(text, { bold: isHeader, sizeHalfPt: isHeader ? 18 : 17, color: isHeader ? '0F172A' : '1E293B' })}
    </w:tc>`;
  };

  const headerRowXml = headers.length
    ? `<w:tr><w:trPr><w:tblHeader/></w:trPr>${headers.map((h, idx) => renderCell(h, widths[idx], true)).join('')}</w:tr>`
    : '';

  const bodyRowsXml = rows
    .map(
      (r) =>
        `<w:tr>${r.map((cell, idx) => renderCell(cell, widths[idx] ?? widths[0], false)).join('')}</w:tr>`
    )
    .join('');

  return `<w:tbl>
  <w:tblPr>
    <w:tblW w:w="${totalTwips}" w:type="dxa"/>
    <w:tblBorders>
      <w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      <w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      <w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
    </w:tblBorders>
  </w:tblPr>
  <w:tblGrid>${gridCols}</w:tblGrid>
  ${headerRowXml}
  ${bodyRowsXml}
</w:tbl>`;
}

export function buildDocxDocumentXml(bodyFragments: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyFragments.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}
