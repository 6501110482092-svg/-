import React from 'react';
import { Upload, FileJson, AlertTriangle, CheckCircle2, Layers, X } from 'lucide-react';
import { CompanyInfo, CustomerInfo, DocumentModel, ProductCatalogItem } from '../types';

export interface ParsedBackupPayload {
  fileName: string;
  exportedAt?: string;
  companies: CompanyInfo[];
  activeCompanyId?: string;
  customers: CustomerInfo[];
  products: ProductCatalogItem[];
  documents: DocumentModel[];
}

interface BackupImportModalProps {
  isOpen: boolean;
  payload: ParsedBackupPayload | null;
  onConfirmMerge: () => void;
  onConfirmReplace: () => void;
  onCancel: () => void;
}

export const BackupImportModal: React.FC<BackupImportModalProps> = ({
  isOpen,
  payload,
  onConfirmMerge,
  onConfirmReplace,
  onCancel,
}) => {
  if (!isOpen || !payload) return null;

  const formattedDate = payload.exportedAt
    ? new Date(payload.exportedAt).toLocaleString('th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'ไม่ระบุวันที่ส่งออก';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 font-['Prompt',sans-serif]">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">ตรวจสอบไฟล์สำรองข้อมูล</h3>
              <p className="text-[11px] text-slate-500 truncate max-w-[240px]">{payload.fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-slate-600">
              <span>วันที่สำรองไฟล์:</span>
              <span className="font-semibold text-slate-800">{formattedDate}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/70">
              <div className="bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                <div className="text-[10px] text-slate-500">เอกสารทั้งหมด</div>
                <div className="text-sm font-bold text-indigo-700">
                  {payload.documents.length} ฉบับ
                </div>
              </div>
              <div className="bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                <div className="text-[10px] text-slate-500">กิจการ / สาขา</div>
                <div className="text-sm font-bold text-slate-800">
                  {payload.companies.length} แห่ง
                </div>
              </div>
              <div className="bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                <div className="text-[10px] text-slate-500">สมุดลูกค้า</div>
                <div className="text-sm font-bold text-slate-800">
                  {payload.customers.length} ราย
                </div>
              </div>
              <div className="bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                <div className="text-[10px] text-slate-500">สินค้า & บริการ</div>
                <div className="text-sm font-bold text-slate-800">
                  {payload.products.length} รายการ
                </div>
              </div>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              เลือกรูปแบบการนำเข้า: <strong>รวมกับข้อมูลเดิม</strong> จะเพิ่มเฉพาะรายการใหม่และอัปเดตรายการที่รหัสตรงกัน หรือ <strong>กู้คืนทับทั้งหมด</strong> เพื่อย้อนกลับไปใช้ข้อมูลตามไฟล์นี้ทั้งหมด
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={onConfirmMerge}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              <Layers className="w-4 h-4" />
              <span>นำเข้าและรวมกับข้อมูลเดิม (แนะนำ)</span>
            </button>

            <button
              type="button"
              onClick={onConfirmReplace}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>กู้คืนทับข้อมูลทั้งหมด</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <span>ยกเลิก</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
