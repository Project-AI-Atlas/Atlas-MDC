import type { EngineeringResult, MasterStandards, ProjectDeal } from '../types/mdc';
import { build15PointSummaryRows } from './csvPdfExporters';
import { formatMoney } from './engineeringEngine';

function xmlEscape(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Pure-TS CRC32 + Uncompressed ZIP builder for valid ECMA-376 .docx packages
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
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries: { path: string; content: string }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Store (0 = uncompressed)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x21, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory file header signature
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const c of centralParts) centralSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of central directory signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.length;
  }
  for (const c of centralParts) {
    out.set(c, pos);
    pos += c.length;
  }
  out.set(eocd, pos);
  return out;
}

function wParagraph(
  text: string,
  opts: {
    bold?: boolean;
    color?: string;
    sizeHalfPt?: number;
    spaceAfter?: number;
    spaceBefore?: number;
  } = {}
): string {
  const sz = opts.sizeHalfPt || 20; // 10pt default
  const color = opts.color || '1E293B';
  const before = opts.spaceBefore ?? 60;
  const after = opts.spaceAfter ?? 120;
  return `<w:p>
    <w:pPr><w:spacing w:before="${before}" w:after="${after}"/></w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
        ${opts.bold ? '<w:b/>' : ''}
        <w:color w:val="${color}"/>
        <w:sz w:val="${sz}"/>
      </w:rPr>
      <w:t xml:space="preserve">${xmlEscape(text)}</w:t>
    </w:r>
  </w:p>`;
}

function wTable(headers: string[], rows: string[][]): string {
  const headerXml = `<w:tr>
    ${headers
      .map(
        h => `<w:tc>
        <w:tcPr>
          <w:shd w:val="clear" w:color="auto" w:fill="002870"/>
          <w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tcMar>
        </w:tcPr>
        <w:p><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xmlEscape(h)}</w:t></w:r></w:p>
      </w:tc>`
      )
      .join('')}
  </w:tr>`;

  const bodyXml = rows
    .map((row, idx) => {
      const fill = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
      return `<w:tr>
        ${row
          .map(
            (cell, cIdx) => `<w:tc>
            <w:tcPr>
              <w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>
              <w:tcMar><w:top w:w="65" w:type="dxa"/><w:bottom w:w="65" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar>
            </w:tcPr>
            <w:p><w:r><w:rPr>${cIdx === 0 ? '<w:b/>' : ''}<w:color w:val="1E293B"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xmlEscape(cell)}</w:t></w:r></w:p>
          </w:tc>`
          )
          .join('')}
      </w:tr>`;
    })
    .join('');

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="5000" w:type="pct"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
      </w:tblBorders>
    </w:tblPr>
    ${headerXml}
    ${bodyXml}
  </w:tbl>`;
}

export function exportExecutiveWordDossierDocx(
  project: ProjectDeal,
  eng: EngineeringResult,
  standards: MasterStandards
): void {
  const mw = (eng.totalDesignContKw / 1000).toFixed(2);
  const preTax = formatMoney(eng.totals.sellingPreTax, project.currency, standards);
  const grandTotal = formatMoney(eng.totals.grandTotal, project.currency, standards);
  const tco5 = formatMoney(eng.fiveYearTcoInr, project.currency, standards);
  const summaryRows = build15PointSummaryRows(project, eng);

  const briefing =
    project.storyboardBriefing ||
    `This turnkey proposal establishes a ${mw} MW continuous AI compute infrastructure for ${
      project.client || 'Enterprise Authority'
    } in ${project.cityQuery} (${project.seismicZone}, ${project.peakDryBulb}°C DB / ${
      project.peakWetBulb
    }°C WB). The facility deploys ${
      project.shellArchitecture === 'BnM_Hall'
        ? `a Brick-and-Mortar Technical Hall (${project.bnmHallLengthM}m × ${project.bnmHallWidthM}m)`
        : `${eng.pods.length} factory-integrated Modular Corten-A Pods (${eng.totalItWhiteSpaceSqm} m² white-space)`
    } engineered for ${project.uptimeTier} availability, achieving an annualized PUE of ${
      eng.pueAnnualized
    } at a pre-tax investment of ${preTax} (${tco5} 5-year lifecycle TCO).`;

  const sectionsXml: string[] = [
    wParagraph('MDC STUDIO • TURNKEY AI INFRASTRUCTURE DOSSIER', {
      bold: true,
      color: 'FF5539',
      sizeHalfPt: 20,
      spaceBefore: 0,
      spaceAfter: 60
    }),
    wParagraph(project.name || 'AI Modular Data Center Proposal', {
      bold: true,
      color: '002870',
      sizeHalfPt: 38,
      spaceBefore: 0,
      spaceAfter: 80
    }),
    wParagraph(
      `Client: ${project.client || 'Enterprise Authority'}  |  Site: ${project.cityQuery} (${project.seismicZone})  |  Date: ${new Date().toISOString().slice(0, 10)}`,
      { bold: true, color: '475569', sizeHalfPt: 20, spaceAfter: 180 }
    ),
    wParagraph('1. Executive Architectural Briefing', {
      bold: true,
      color: '002870',
      sizeHalfPt: 26,
      spaceBefore: 160,
      spaceAfter: 100
    }),
    wParagraph(briefing, { sizeHalfPt: 21, spaceAfter: 180 }),
    wTable(
      ['Headline Metric', 'Engineered Baseline'],
      [
        ['Continuous IT Load', `${mw} MW (${eng.dlcRacks.length} DLC Racks + ${eng.acRacks.length} AC Racks)`],
        ['Annualized / Peak Design PUE', `${eng.pueAnnualized} / ${eng.puePeakDesign} (${eng.coolingMode})`],
        ['Availability & Redundancy', `${project.uptimeTier} • Trafo ${eng.trafoCalc.activeN}+${eng.trafoCalc.redundantR}, UPS ${eng.upsCalc.activeN}+${eng.upsCalc.redundantR}, DG ${eng.dgCalc.activeN}+${eng.dgCalc.redundantR}`],
        ['Non-IT Turnkey CapEx (Pre-Tax)', `${preTax} (Incl. ${project.gstPct}% GST: ${grandTotal})`],
        ['5-Year Lifecycle TCO & MII', `${tco5} • ${eng.mii.miiClassLabel}`]
      ]
    ),
    wParagraph('2. 15-Point Engineering & Site Specification', {
      bold: true,
      color: '002870',
      sizeHalfPt: 26,
      spaceBefore: 240,
      spaceAfter: 100
    }),
    wTable(['Specification Parameter', 'Engineered Value'], summaryRows),
    wParagraph('3. Master Equipment Schedule', {
      bold: true,
      color: '002870',
      sizeHalfPt: 26,
      spaceBefore: 240,
      spaceAfter: 100
    }),
    wTable(
      ['Tag', 'Subsystem', 'Location', 'Make & Model', 'Rating & N+R', 'Area / Wt'],
      eng.equipmentSchedule.map(eq => [
        eq.assetTag,
        eq.equipmentName,
        eq.location,
        `${eq.make} ${eq.model}`,
        eq.ratingAndRedundancy,
        `${eq.footprintSqm} m² / ${(eq.operatingWeightKg / 1000).toFixed(1)}T`
      ])
    ),
    wParagraph('4. Consolidated Bill of Quantities (BOQ)', {
      bold: true,
      color: '002870',
      sizeHalfPt: 26,
      spaceBefore: 240,
      spaceAfter: 100
    }),
    wTable(
      ['Category', 'Subsystem Scope', 'OEM Make & Model', 'Qty', `Pre-Tax (${project.currency})`],
      [
        ...eng.bomItems.map(it => [
          it.category,
          it.label,
          `${it.make} (${it.model})`,
          String(it.qty),
          formatMoney(it.sellingPreTax, project.currency, standards)
        ]),
        ['TOTAL PRE-TAX', `${eng.bomItems.length} Line Items`, `Incl. ${project.gstPct}% GST: ${grandTotal}`, '', preTax]
      ]
    ),
    wParagraph('5. L1–L5 Turnkey Commissioning & Acceptance Gates', {
      bold: true,
      color: '002870',
      sizeHalfPt: 26,
      spaceBefore: 240,
      spaceAfter: 100
    }),
    wTable(
      ['Commissioning Level', 'Verification Scope', 'Acceptance Gate'],
      eng.commissioningSchedule.map(c => [c.level, c.scope, c.gate])
    )
  ];

  if (project.reviewNotes && project.reviewNotes.length > 0) {
    sectionsXml.push(
      wParagraph('6. Client Review Notes & Action Items', {
        bold: true,
        color: '002870',
        sizeHalfPt: 26,
        spaceBefore: 240,
        spaceAfter: 100
      }),
      wTable(
        ['Stage', 'Note Title', 'Discussion & Action Items'],
        project.reviewNotes.map(n => [n.stageLabel, n.title, n.body || 'Sketch attached in workspace'])
      )
    );
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${sectionsXml.join('\n')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zipBytes = buildZipArchive([
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: relsXml },
    { path: 'word/document.xml', content: documentXml }
  ]);

  const blob = new Blob([zipBytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(project.name || 'MDC_Proposal').replace(/[^a-zA-Z0-9_-]+/g, '_')}_Proposal_Dossier.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
