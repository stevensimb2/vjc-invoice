import { useEffect, useRef, useState } from 'react';
import type { DocumentData } from '../types/document';
import {
  computeDocumentTotals,
  computeItemSubtotal,
  formatIndonesianDate,
  formatRupiah,
  formatTaxLabel,
  formatTerbilang,
} from '../utils/formatters';

interface DocumentPreviewProps {
  doc: DocumentData;
}

type ZoomMode = 'fit' | '0.75' | '1';

// A4 at 96 DPI: 210mm x 297mm -> 794px x 1123px (25.4mm margin -> 96px)
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

export function DocumentPreview({ doc }: DocumentPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit');
  const [fitScale, setFitScale] = useState(0.75);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateFit = () => {
      const available = el.clientWidth - 32;
      if (available > 0) {
        setFitScale(Math.min(1, Math.max(0.35, available / A4_WIDTH_PX)));
      }
    };

    updateFit();
    const observer = new ResizeObserver(updateFit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = zoomMode === 'fit' ? fitScale : Number(zoomMode);
  const totals = computeDocumentTotals(doc);
  const terbilangText = doc.terbilangOverride.trim() || formatTerbilang(totals.grandTotal);
  const receiverLabel = doc.receiverName.trim()
    ? `(${doc.receiverName.trim()})`
    : '(________________________)';

  return (
    <div className="ui-enter flex flex-col overflow-hidden rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            Pratinjau A4
          </span>
          <span className="h-4 w-px bg-[var(--hairline-strong)]" aria-hidden="true" />
          <span className="text-[12px] tabular-nums text-[var(--text-primary)]">
            {doc.documentNumber || '-'}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-[10px] bg-[var(--surface-sunken)] p-1">
          {(
            [
              { id: 'fit', label: 'Fit' },
              { id: '0.75', label: '75%' },
              { id: '1', label: '100%' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setZoomMode(opt.id)}
              className={`ui-transition h-7 rounded-[6px] px-2 text-[12px] font-medium tabular-nums active:scale-[0.98] ${
                zoomMode === opt.id
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desk Canvas */}
      <div
        ref={containerRef}
        className="flex justify-center overflow-auto bg-[var(--surface-sunken)] p-4 sm:p-6"
      >
        <div
          style={{
            width: `${Math.round(A4_WIDTH_PX * scale)}px`,
            height: `${Math.round(A4_HEIGHT_PX * scale)}px`,
          }}
          className="shrink-0"
        >
          {/* Exact A4 Page Sheet */}
          <div
            style={{
              width: `${A4_WIDTH_PX}px`,
              minHeight: `${A4_HEIGHT_PX}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="font-doc relative overflow-hidden bg-white text-black shadow-xl"
          >
            {/* Full-bleed Letterhead Banner (0, 0, 210x42mm -> 794x159px) */}
            <img
              src="/assets/vjc-letterhead.png"
              alt="Vens Jaya Computindo Header"
              className="pointer-events-none absolute top-0 left-0 z-0 h-[159px] w-full object-fill select-none"
            />

            {/* Centered VJC Watermark (36.6, 96, 136.8x96mm -> left 138px, top 363px, 517x363px) */}
            {doc.includeWatermark && (
              <img
                src="/assets/vjc-watermark.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute top-[363px] left-[138px] z-0 h-[363px] w-[517px] select-none"
              />
            )}

            {/* Document Content Layer (margins 25.4mm = 96px L/R/B) */}
            <div className="relative z-10 px-[96px] pt-[185px] pb-[96px]">
              {doc.type === 'penawaran' && (
                <div>
                  <h2 className="text-[24px] font-bold leading-tight">Penawaran</h2>
                  <p className="mt-1 text-right text-[14.5px]">
                    {doc.city || 'Bogor'}, {formatIndonesianDate(doc.date, true)}
                  </p>

                  <div className="mt-4 space-y-1 text-[14.5px]">
                    <div className="flex">
                      <span className="w-[116px] shrink-0">Customer</span>
                      <span className="break-words">{doc.customerName || '-'}</span>
                    </div>
                    <div className="flex">
                      <span className="w-[116px] shrink-0">No. Hal</span>
                      <span>{doc.documentNumber || '-'}</span>
                    </div>
                    <div className="flex">
                      <span className="w-[116px] shrink-0">Perihal</span>
                      <span>{doc.subject || 'Penawaran Harga'}</span>
                    </div>
                  </div>

                  <p className="mt-4 text-[14.5px]">Dengan Hormat,</p>
                  <p className="mt-1.5 text-justify text-[14.5px] leading-[1.42]">
                    {doc.introText}
                  </p>

                  {/* Grid Table 2 Accent 4 */}
                  <table className="mt-4 w-full border-collapse text-[13.3px]">
                    <thead>
                      <tr className="bg-white">
                        <th className="w-[42px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          No.
                        </th>
                        <th className="w-[268px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Description
                        </th>
                        <th className="w-[123px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Unit Price
                        </th>
                        <th className="w-[45px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Qty
                        </th>
                        <th className="w-[123px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Subtotal
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.items.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={idx % 2 === 0 ? 'bg-[#CAEDFB]/95' : 'bg-transparent'}
                        >
                          <td className="border-t border-b border-[#60CAF3] px-2 py-1.5 text-center font-bold">
                            {idx + 1}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-left leading-[1.35] whitespace-pre-wrap break-words">
                            {item.description.trim() ? item.description : '-'}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-center">
                            {item.unitPrice != null ? formatRupiah(item.unitPrice) : '-'}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-center">
                            {item.qty}
                          </td>
                          <td className="border-t border-b border-l border-[#60CAF3] px-2 py-1.5 text-center">
                            {formatRupiah(computeItemSubtotal(item))}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-transparent font-bold">
                        <td
                          colSpan={4}
                          className="border-t border-b border-[#60CAF3] px-2 py-1.5 text-center"
                        >
                          Grand Total
                        </td>
                        <td className="border-t border-b border-l border-[#60CAF3] px-2 py-1.5 text-center">
                          {formatRupiah(totals.subtotal)}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Bottom Split: Left notes/terms & Right signature/stamp */}
                  <div className="mt-7 flex items-start justify-between gap-4">
                    <div className="max-w-[356px]">
                      {doc.penawaranNote1.trim() && (
                        <p className="text-[13.3px] italic leading-snug">
                          {doc.penawaranNote1}
                        </p>
                      )}
                      {doc.penawaranNote2.trim() && (
                        <p className="text-[13.3px] italic leading-snug">
                          {doc.penawaranNote2}
                        </p>
                      )}

                      <div className="mt-3 text-[10.7px] leading-[1.35] text-[#7F7F7F]">
                        {doc.footerTerms.trim() && <p>{doc.footerTerms}</p>}
                        {doc.footerPayment.trim() && <p>{doc.footerPayment}</p>}
                        {doc.footerValidity.trim() && <p>{doc.footerValidity}</p>}
                        {doc.footerClosing.trim() && (
                          <p className="mt-2 font-bold">{doc.footerClosing}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex w-[202px] shrink-0 flex-col items-center text-center text-[14.5px]">
                      <span>Hormat Kami</span>
                      <div className="relative flex h-[134px] w-full items-center justify-center">
                        {doc.includeStamp && (
                          <img
                            src="/assets/vjc-stamp.png"
                            alt="Stempel VJC"
                            className="h-[133px] w-[202px] object-contain"
                          />
                        )}
                      </div>
                      <span>{doc.signerName || 'Vens Jaya Computindo'}</span>
                    </div>
                  </div>
                </div>
              )}

              {doc.type === 'invoice' && (
                <div>
                  <h2 className="text-[24px] font-bold leading-tight">Invoice</h2>
                  <p className="mt-1 text-right text-[14.5px]">
                    {doc.city || 'Bogor'}, {formatIndonesianDate(doc.date, true)}
                  </p>

                  <div className="mt-4 space-y-1 text-[14.5px]">
                    <div className="flex">
                      <span className="w-[116px] shrink-0">Customer</span>
                      <span className="break-words">{doc.customerName || '-'}</span>
                    </div>
                    <div className="flex">
                      <span className="w-[116px] shrink-0">No. Invoice</span>
                      <span>{doc.documentNumber || '-'}</span>
                    </div>
                  </div>

                  {/* Grid Table 2 Accent 4 */}
                  <table className="mt-7 w-full border-collapse text-[13.3px]">
                    <thead>
                      <tr className="bg-white">
                        <th className="w-[42px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          No.
                        </th>
                        <th className="w-[268px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Description
                        </th>
                        <th className="w-[123px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Unit Price
                        </th>
                        <th className="w-[45px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Qty
                        </th>
                        <th className="w-[123px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Subtotal
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.items.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={idx % 2 === 0 ? 'bg-[#CAEDFB]/95' : 'bg-transparent'}
                        >
                          <td className="border-t border-b border-[#60CAF3] px-2 py-1.5 text-center font-bold">
                            {idx + 1}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-left leading-[1.35] whitespace-pre-wrap break-words">
                            {item.description.trim() ? item.description : '-'}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-center">
                            {item.unitPrice != null ? formatRupiah(item.unitPrice) : ''}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-center">
                            {item.qty}
                          </td>
                          <td className="border-t border-b border-l border-[#60CAF3] px-2 py-1.5 text-center">
                            {formatRupiah(computeItemSubtotal(item))}
                          </td>
                        </tr>
                      ))}
                      {totals.includeTax && (
                        <tr className="bg-transparent font-bold">
                          <td
                            colSpan={4}
                            className="border-t border-b border-[#60CAF3] px-2 py-1.5 text-center"
                          >
                            {formatTaxLabel(totals.taxRate)}
                          </td>
                          <td className="border-t border-b border-l border-[#60CAF3] px-2 py-1.5 text-center">
                            {formatRupiah(totals.taxAmount)}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-transparent font-bold">
                        <td
                          colSpan={4}
                          className="border-t border-b border-[#60CAF3] px-2 py-1.5 text-center"
                        >
                          Grand Total
                        </td>
                        <td className="border-t border-b border-l border-[#60CAF3] px-2 py-1.5 text-center">
                          {formatRupiah(totals.grandTotal)}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-2.5 text-right text-[13.3px] italic">{terbilangText}</p>

                  {/* Signatures */}
                  <div className="mt-10 grid grid-cols-2 items-start">
                    <div className="flex flex-col items-center text-center">
                      <span className="text-[13.3px]">Hormat Kami,</span>
                      <div className="relative flex h-[118px] w-full items-center justify-center">
                        {doc.includeStamp && (
                          <img
                            src="/assets/vjc-stamp.png"
                            alt="Stempel VJC"
                            className="h-[133px] w-[202px] object-contain"
                          />
                        )}
                      </div>
                      <span className="text-[14.5px]">
                        {doc.signerName || 'Vens Jaya Computindo'}
                      </span>
                      {doc.signerPhone.trim() && (
                        <span className="text-[14px]">{doc.signerPhone}</span>
                      )}
                    </div>

                    <div className="flex flex-col items-center text-center">
                      <span className="text-[13.3px]">Penerima</span>
                      <div className="h-[118px]" />
                      <span className="text-[14.5px]">{receiverLabel}</span>
                    </div>
                  </div>

                  {/* Bottom-left footer block */}
                  <div className="mt-7 max-w-[416px] text-[11.3px] leading-[1.35] text-[#333333]">
                    {doc.footerTerms.trim() && <p>{doc.footerTerms}</p>}
                    {(doc.footerPayment.trim() || doc.footerValidity.trim()) && (
                      <p className="text-[#444444]">
                        {[doc.footerPayment.trim(), doc.footerValidity.trim()]
                          .filter(Boolean)
                          .join(' ')}
                      </p>
                    )}
                    {doc.footerClosing.trim() && (
                      <p className="mt-1 font-bold">{doc.footerClosing}</p>
                    )}
                  </div>
                </div>
              )}

              {doc.type === 'surat_jalan' && (
                <div>
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 className="text-[21.3px] font-bold leading-tight">Surat Jalan</h2>
                    <span className="text-[14px]">
                      {doc.city || 'Bogor'}, {formatIndonesianDate(doc.date, false)}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1 text-[14px]">
                    <div className="flex">
                      <span className="w-[108px] shrink-0">Customer</span>
                      <span className="break-words">{doc.customerName || '-'}</span>
                    </div>
                    <div className="flex">
                      <span className="w-[108px] shrink-0">No. Surat</span>
                      <span>{doc.documentNumber || '-'}</span>
                    </div>
                  </div>

                  {/* 4-column Grid Table 2 Accent 4 */}
                  <table className="mt-5 w-full border-collapse text-[13.3px]">
                    <thead>
                      <tr className="bg-white">
                        <th className="w-[44px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          No.
                        </th>
                        <th className="w-[328px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Description
                        </th>
                        <th className="w-[48px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Qty
                        </th>
                        <th className="w-[181px] border-b-[2px] border-[#60CAF3] px-2 py-2 text-center font-bold">
                          Keterangan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.items.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={idx % 2 === 0 ? 'bg-[#CAEDFB]/95' : 'bg-transparent'}
                        >
                          <td className="border-t border-b border-[#60CAF3] px-2 py-1.5 text-center font-bold">
                            {idx + 1}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-left leading-[1.35] whitespace-pre-wrap break-words">
                            {item.description.trim() ? item.description : '-'}
                          </td>
                          <td className="border border-r-0 border-[#60CAF3] px-2 py-1.5 text-center">
                            {item.qty}
                          </td>
                          <td className="border-t border-b border-l border-[#60CAF3] px-2 py-1.5 text-left">
                            {item.notes}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Signatures */}
                  <div className="mt-14 grid grid-cols-2 items-start text-[14px]">
                    <div className="flex flex-col items-center text-center">
                      <span>Hormat Kami,</span>
                      <div className="relative flex h-[116px] w-full items-center justify-center">
                        {doc.includeStamp && (
                          <img
                            src="/assets/vjc-stamp.png"
                            alt="Stempel VJC"
                            className="h-[133px] w-[202px] object-contain"
                          />
                        )}
                      </div>
                      <span>{doc.signerName || 'Vens Jaya Computindo'}</span>
                    </div>

                    <div className="flex flex-col items-center text-center">
                      <span>Penerima</span>
                      <div className="h-[116px]" />
                      <span>{receiverLabel}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
