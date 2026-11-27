/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Download, Upload, HardDriveDownload } from 'lucide-react';
import {
  DocumentModel,
  DocumentType,
  DocumentStatus,
  CompanyInfo,
  CustomerInfo,
  ProductCatalogItem,
} from './types';
import {
  initialCompanies,
  initialCompanyInfo,
  initialCustomers,
  initialProductCatalog,
  createSampleDocuments,
} from './utils/sampleData';
import {
  safeGetLocal,
  getStoredItem,
  setStoredItem,
  requestPersistentStorage,
} from './utils/storage';
import { Navbar } from './components/Navbar';
import { DashboardStats } from './components/DashboardStats';
import { DocumentList } from './components/DocumentList';
import { DocumentEditor } from './components/DocumentEditor';
import { DocumentPreview } from './components/DocumentPreview';
import { CompanyProfileModal } from './components/CompanyProfileModal';
import { CustomerModal } from './components/CustomerModal';
import { ProductCatalogModal } from './components/ProductCatalogModal';
import { ConvertDocumentModal } from './components/ConvertDocumentModal';
import { ConfirmModal } from './components/ConfirmModal';
import { BackupImportModal, ParsedBackupPayload } from './components/BackupImportModal';

function mergeById<T extends { id?: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of existing) {
    const key = item.id || JSON.stringify(item);
    map.set(key, item);
  }
  for (const item of incoming) {
    const key = item.id || JSON.stringify(item);
    map.set(key, item);
  }
  return Array.from(map.values());
}

export default function App() {
  // Persistence with Safe IndexedDB + LocalStorage
  const [companies, setCompanies] = useState<CompanyInfo[]>(() => {
    const storedList = safeGetLocal('thai_docflow_companies', null);
    if (storedList && Array.isArray(storedList) && storedList.length > 0) {
      return storedList;
    }
    const legacySingle = safeGetLocal('thai_docflow_company', null);
    if (legacySingle && legacySingle.name) {
      return [
        {
          ...legacySingle,
          id: legacySingle.id || 'company-hq',
          profileName: legacySingle.profileName || 'สำนักงานใหญ่',
          isDefault: true,
        },
      ];
    }
    return initialCompanies;
  });

  const [activeCompanyId, setActiveCompanyId] = useState<string>(() => {
    const savedActive = safeGetLocal<string | null>('thai_docflow_active_company', null);
    if (savedActive) return savedActive;
    const defaultComp = companies.find((c) => c.isDefault) || companies[0];
    return defaultComp?.id || 'company-hq';
  });

  const [customers, setCustomers] = useState<CustomerInfo[]>(() =>
    safeGetLocal('thai_docflow_customers', initialCustomers)
  );

  const [products, setProducts] = useState<ProductCatalogItem[]>(() =>
    safeGetLocal('thai_docflow_products', initialProductCatalog)
  );

  const [documents, setDocuments] = useState<DocumentModel[]>(() =>
    safeGetLocal('thai_docflow_documents', createSampleDocuments())
  );

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
    safeGetLocal<string | null>('thai_docflow_last_backup', null)
  );

  const [isLocalHydrated, setIsLocalHydrated] = useState(false);

  // Active Company / Branch reference
  const activeCompany =
    companies.find((c) => c.id === activeCompanyId) ||
    companies.find((c) => c.isDefault) ||
    companies[0] ||
    initialCompanyInfo;

  // Request browser Persistent Storage & hydrate from IndexedDB BEFORE enabling local writes
  useEffect(() => {
    let isMounted = true;
    requestPersistentStorage().catch(() => {});

    (async () => {
      try {
        const [
          savedCompanies,
          savedActiveId,
          savedCustomers,
          savedProducts,
          savedDocs,
          savedLastBackup,
        ] = await Promise.all([
          getStoredItem('thai_docflow_companies', companies),
          getStoredItem<string | null>('thai_docflow_active_company', activeCompanyId),
          getStoredItem('thai_docflow_customers', customers),
          getStoredItem('thai_docflow_products', products),
          getStoredItem('thai_docflow_documents', documents),
          getStoredItem<string | null>('thai_docflow_last_backup', lastBackupAt),
        ]);
        if (isMounted) {
          if (savedCompanies && Array.isArray(savedCompanies) && savedCompanies.length > 0) {
            setCompanies(savedCompanies);
          }
          if (savedActiveId) {
            setActiveCompanyId(savedActiveId);
          }
          if (savedCustomers && Array.isArray(savedCustomers)) setCustomers(savedCustomers);
          if (savedProducts && Array.isArray(savedProducts)) setProducts(savedProducts);
          if (savedDocs && Array.isArray(savedDocs)) setDocuments(savedDocs);
          if (savedLastBackup) setLastBackupAt(savedLastBackup);
        }
      } catch (err) {
        console.warn('Error hydrating from persistent storage:', err);
      } finally {
        if (isMounted) {
          setIsLocalHydrated(true);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  // Save to Safe Storage ONLY AFTER initial local hydration finishes (prevents overwriting IndexedDB)
  useEffect(() => {
    if (!isLocalHydrated) return;
    setStoredItem('thai_docflow_companies', companies).catch(console.error);
  }, [companies, isLocalHydrated]);

  useEffect(() => {
    if (!isLocalHydrated) return;
    setStoredItem('thai_docflow_active_company', activeCompanyId).catch(console.error);
  }, [activeCompanyId, isLocalHydrated]);

  useEffect(() => {
    if (!isLocalHydrated) return;
    setStoredItem('thai_docflow_customers', customers).catch(console.error);
  }, [customers, isLocalHydrated]);

  useEffect(() => {
    if (!isLocalHydrated) return;
    setStoredItem('thai_docflow_products', products).catch(console.error);
  }, [products, isLocalHydrated]);

  useEffect(() => {
    if (!isLocalHydrated) return;
    setStoredItem('thai_docflow_documents', documents).catch(console.error);
  }, [documents, isLocalHydrated]);

  useEffect(() => {
    if (!isLocalHydrated) return;
    setStoredItem('thai_docflow_last_backup', lastBackupAt).catch(console.error);
  }, [lastBackupAt, isLocalHydrated]);

  // Views & Active State
  const [viewMode, setViewMode] = useState<'list' | 'editor' | 'preview'>('list');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [editingDoc, setEditingDoc] = useState<DocumentModel | null>(null);
  const [newDocType, setNewDocType] = useState<DocumentType>('quotation');

  // Modals & Dialogs
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [convertDoc, setConvertDoc] = useState<DocumentModel | null>(null);
  const [deleteTargetDoc, setDeleteTargetDoc] = useState<DocumentModel | null>(null);
  const [pendingImport, setPendingImport] = useState<ParsedBackupPayload | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Auto hide toast after 3.5s
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Active document object
  const activeDocument = documents.find((d) => d.id === selectedDocId) || documents[0];

  // Document Handlers
  const handleStartCreateNew = (type: DocumentType = 'quotation') => {
    setEditingDoc(null);
    setNewDocType(type);
    setViewMode('editor');
  };

  const handleStartEdit = (doc: DocumentModel) => {
    setEditingDoc(doc);
    setViewMode('editor');
  };

  const handleViewDoc = (doc: DocumentModel) => {
    setSelectedDocId(doc.id);
    setViewMode('preview');
  };

  const handleSaveDocument = (savedDoc: DocumentModel, viewImmediately = true) => {
    setDocuments((prev) => {
      const existsIndex = prev.findIndex((d) => d.id === savedDoc.id);
      if (existsIndex >= 0) {
        const updated = [...prev];
        updated[existsIndex] = savedDoc;
        return updated;
      }
      return [savedDoc, ...prev];
    });

    setToastMessage({
      text: `บันทึกเอกสาร ${savedDoc.documentNumber} เรียบร้อยแล้ว!`,
      type: 'success',
    });

    if (viewImmediately) {
      setSelectedDocId(savedDoc.id);
      setViewMode('preview');
    } else {
      setViewMode('list');
    }
  };

  const handleUpdateDocument = (updatedDoc: DocumentModel) => {
    setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));
    setToastMessage({ text: `อัปเดตเอกสาร ${updatedDoc.documentNumber} สำเร็จ`, type: 'success' });
  };

  const handleUpdateStatus = (id: string, status: DocumentStatus) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status, updatedAt: new Date().toISOString() } : d))
    );
    setToastMessage({ text: 'อัปเดตสถานะเอกสารสำเร็จ', type: 'success' });
  };

  const handleDeleteDocument = (id: string) => {
    const docToDelete = documents.find((d) => d.id === id);
    if (docToDelete) {
      setDeleteTargetDoc(docToDelete);
    }
  };

  const handleConfirmDelete = () => {
    if (deleteTargetDoc) {
      const targetId = deleteTargetDoc.id;
      const targetNum = deleteTargetDoc.documentNumber;
      setDocuments((prev) => prev.filter((d) => d.id !== targetId));
      if (selectedDocId === targetId) {
        setViewMode('list');
      }
      setDeleteTargetDoc(null);
      setToastMessage({ text: `ลบเอกสาร ${targetNum} เรียบร้อยแล้ว`, type: 'success' });
    }
  };

  const handleDuplicateDocument = (doc: DocumentModel) => {
    const newDoc: DocumentModel = {
      ...doc,
      id: `doc-${doc.type}-${Date.now()}`,
      documentNumber: `${doc.documentNumber}-COPY`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setDocuments((prev) => [newDoc, ...prev]);
    setToastMessage({ text: `คัดลอกเอกสาร ${doc.documentNumber} สำเร็จ`, type: 'success' });
  };

  // Company / Multi-Branch Management
  const handleSaveCompanies = (updatedCompanies: CompanyInfo[], newActiveId?: string) => {
    setCompanies(updatedCompanies);
    if (newActiveId) {
      setActiveCompanyId(newActiveId);
    }

    // Propagate company updates (such as headerNameLine1, headerNameLine2, logo, etc.) to all existing documents
    setDocuments((prevDocs) =>
      prevDocs.map((doc) => {
        const matchingComp = updatedCompanies.find(
          (c) =>
            (doc.company?.id && c.id === doc.company.id) ||
            (doc.company?.name && c.name === doc.company.name)
        );
        if (matchingComp) {
          return {
            ...doc,
            company: {
              ...doc.company,
              ...matchingComp,
              headerNameLine1: matchingComp.headerNameLine1,
              headerNameLine2: matchingComp.headerNameLine2,
              headerNameLine3: matchingComp.headerNameLine3,
              signatureUrl: doc.company?.signatureUrl || matchingComp.signatureUrl,
              stampUrl: doc.company?.stampUrl || matchingComp.stampUrl,
            },
            updatedAt: new Date().toISOString(),
          };
        }
        return doc;
      })
    );

    // If currently editing a document, update its company reference too
    if (editingDoc) {
      const match = updatedCompanies.find(
        (c) =>
          (editingDoc.company?.id && c.id === editingDoc.company.id) ||
          (editingDoc.company?.name && c.name === editingDoc.company.name)
      );
      if (match) {
        setEditingDoc((prev) =>
          prev
            ? {
                ...prev,
                company: {
                  ...prev.company,
                  ...match,
                  headerNameLine1: match.headerNameLine1,
                  headerNameLine2: match.headerNameLine2,
                  headerNameLine3: match.headerNameLine3,
                },
              }
            : null
        );
      }
    }

    setToastMessage({
      text: `บันทึกข้อมูลสาขา & กิจการ (${updatedCompanies.length} สาขา) สำเร็จ`,
      type: 'success',
    });
  };

  const handleSwitchActiveCompany = (compBranchId: string) => {
    setActiveCompanyId(compBranchId);
    const targetComp = companies.find((c) => c.id === compBranchId);
    if (targetComp) {
      setToastMessage({
        text: `สลับไปใช้ "${targetComp.profileName || targetComp.name}" เรียบร้อยแล้ว`,
        type: 'success',
      });
    }
  };

  // Customer Management
  const handleSaveCustomer = (cust: CustomerInfo) => {
    setCustomers((prev) => {
      const idx = prev.findIndex((c) => c.id === cust.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = cust;
        return updated;
      }
      return [...prev, cust];
    });
  };

  const handleDeleteCustomer = (id: string) => {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
  };

  // Product Management
  const handleSaveProduct = (prod: ProductCatalogItem) => {
    setProducts((prev) => {
      const idx = prev.findIndex((p) => p.id === prod.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = prod;
        return updated;
      }
      return [...prev, prod];
    });
  };

  const handleDeleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  // Export / Backup
  const handleExportData = () => {
    const now = new Date();
    const exportedAt = now.toISOString();
    const dateStamp = exportedAt.split('T')[0];
    const timeStamp = `${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const data = {
      version: 2,
      companies,
      activeCompanyId,
      companyInfo: activeCompany,
      customers,
      products,
      documents,
      exportedAt,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thai-documents-backup-${dateStamp}-${timeStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLastBackupAt(exportedAt);
    setToastMessage({
      text: `ดาวน์โหลดไฟล์สำรองข้อมูล (${documents.length} เอกสาร) เรียบร้อยแล้ว`,
      type: 'success',
    });
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);

        let parsedCompanies: CompanyInfo[] = [];
        if (parsed.companies && Array.isArray(parsed.companies)) {
          parsedCompanies = parsed.companies;
        } else if (parsed.companyInfo && parsed.companyInfo.name) {
          parsedCompanies = [
            {
              ...parsed.companyInfo,
              id: parsed.companyInfo.id || 'company-hq',
              profileName: parsed.companyInfo.profileName || 'สำนักงานใหญ่',
              isDefault: true,
            },
          ];
        }

        const parsedCustomers: CustomerInfo[] = Array.isArray(parsed.customers)
          ? parsed.customers
          : [];
        const parsedProducts: ProductCatalogItem[] = Array.isArray(parsed.products)
          ? parsed.products
          : [];
        const parsedDocuments: DocumentModel[] = Array.isArray(parsed.documents)
          ? parsed.documents
          : [];

        if (
          parsedCompanies.length === 0 &&
          parsedCustomers.length === 0 &&
          parsedProducts.length === 0 &&
          parsedDocuments.length === 0
        ) {
          setToastMessage({
            text: 'ไม่พบข้อมูลที่ใช้งานได้ในไฟล์นี้ กรุณาตรวจสอบไฟล์สำรองอีกครั้ง',
            type: 'error',
          });
          return;
        }

        setPendingImport({
          fileName: file.name,
          exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
          companies: parsedCompanies,
          activeCompanyId:
            typeof parsed.activeCompanyId === 'string' ? parsed.activeCompanyId : undefined,
          customers: parsedCustomers,
          products: parsedProducts,
          documents: parsedDocuments,
        });
      } catch {
        setToastMessage({
          text: 'ไฟล์ข้อมูลไม่ถูกต้อง กรุณาเลือกไฟล์ .json ที่สำรองไว้จากระบบ',
          type: 'error',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImportMerge = () => {
    if (!pendingImport) return;
    if (pendingImport.companies.length > 0) {
      setCompanies((prev) => mergeById(prev, pendingImport.companies));
    }
    if (pendingImport.customers.length > 0) {
      setCustomers((prev) => mergeById(prev, pendingImport.customers));
    }
    if (pendingImport.products.length > 0) {
      setProducts((prev) => mergeById(prev, pendingImport.products));
    }
    if (pendingImport.documents.length > 0) {
      setDocuments((prev) => mergeById(prev, pendingImport.documents));
    }
    setPendingImport(null);
    setToastMessage({
      text: `นำเข้าและรวมข้อมูล (${pendingImport.documents.length} เอกสาร) เรียบร้อยแล้ว!`,
      type: 'success',
    });
  };

  const handleConfirmImportReplace = () => {
    if (!pendingImport) return;
    if (pendingImport.companies.length > 0) {
      setCompanies(pendingImport.companies);
      const nextActive =
        pendingImport.activeCompanyId ||
        pendingImport.companies.find((c) => c.isDefault)?.id ||
        pendingImport.companies[0]?.id;
      if (nextActive) setActiveCompanyId(nextActive);
    }
    setCustomers(pendingImport.customers);
    setProducts(pendingImport.products);
    setDocuments(pendingImport.documents);
    setPendingImport(null);
    setToastMessage({
      text: `กู้คืนข้อมูลทั้งหมดจากไฟล์สำรอง (${pendingImport.documents.length} เอกสาร) สำเร็จ!`,
      type: 'success',
    });
  };

  const formattedLastBackup = lastBackupAt
    ? new Date(lastBackupAt).toLocaleString('th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-['Prompt',sans-serif] flex flex-col">
      {/* Top Navigation */}
      <Navbar
        companyName={activeCompany.name}
        companies={companies}
        activeCompany={activeCompany}
        onSwitchActiveCompany={handleSwitchActiveCompany}
        onOpenCompanyProfile={() => setShowCompanyModal(true)}
        onOpenCustomers={() => setShowCustomerModal(true)}
        onOpenProducts={() => setShowProductModal(true)}
        onCreateNewDoc={handleStartCreateNew}
      />

      {/* Main View Router */}
      <main className="flex-1">
        {viewMode === 'editor' && (
          <DocumentEditor
            initialDocument={editingDoc}
            defaultType={newDocType}
            companies={companies}
            companyInfo={activeCompany}
            customers={customers}
            products={products}
            existingDocsCount={documents.length}
            onSave={handleSaveDocument}
            onCancel={() => setViewMode('list')}
            onSaveCustomer={handleSaveCustomer}
            onDeleteCustomer={handleDeleteCustomer}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onOpenCompanyModal={() => setShowCompanyModal(true)}
          />
        )}

        {viewMode === 'preview' &&
          (activeDocument ? (
            <DocumentPreview
              document={activeDocument}
              onBack={() => setViewMode('list')}
              onEdit={handleStartEdit}
              onConvert={(doc) => setConvertDoc(doc)}
              onDelete={handleDeleteDocument}
              onUpdateStatus={handleUpdateStatus}
              onUpdateDocument={handleUpdateDocument}
            />
          ) : (
            <div className="max-w-md mx-auto my-16 bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-4 shadow-sm">
              <p className="text-slate-700 font-semibold text-sm">ไม่พบเอกสารที่ต้องการดูตัวอย่าง</p>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              >
                กลับสู่หน้ารายการเอกสาร
              </button>
            </div>
          ))}

        {viewMode === 'list' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            {/* Local Backup & Restore Bar */}
            <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <HardDriveDownload className="w-5 h-5" />
                </div>
                <div className="text-xs leading-relaxed">
                  <div className="font-bold text-slate-900">
                    สำรองและกู้คืนข้อมูลลงเครื่อง (.json)
                  </div>
                  <div className="text-slate-500">
                    ข้อมูลปัจจุบัน: เอกสาร {documents.length} ฉบับ • ลูกค้า {customers.length} ราย • สินค้า {products.length} รายการ • สาขา {companies.length} แห่ง
                    {formattedLastBackup ? (
                      <span className="text-emerald-700 font-medium">
                        {' '}
                        • สำรองล่าสุด: {formattedLastBackup}
                      </span>
                    ) : (
                      <span className="text-amber-700 font-medium">
                        {' '}
                        • แนะนำให้ดาวน์โหลดไฟล์สำรองเก็บไว้เป็นระยะ
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportData}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ดาวน์โหลดไฟล์สำรอง (.json)</span>
                </button>

                <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>นำเข้าไฟล์สำรอง (.json)</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      handleImportData(e);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Dashboard Overview Cards */}
            <DashboardStats documents={documents} onCreateNew={handleStartCreateNew} />

            {/* Document Manager & Filterable Table */}
            <DocumentList
              documents={documents}
              onView={handleViewDoc}
              onEdit={handleStartEdit}
              onConvert={(doc) => setConvertDoc(doc)}
              onDuplicate={handleDuplicateDocument}
              onDelete={handleDeleteDocument}
              onCreateNew={handleStartCreateNew}
              onUpdateStatus={handleUpdateStatus}
              onExportData={handleExportData}
              onImportData={handleImportData}
            />
          </div>
        )}
      </main>

      {/* Global Modals */}
      <CompanyProfileModal
        isOpen={showCompanyModal}
        onClose={() => setShowCompanyModal(false)}
        companies={companies}
        activeCompanyId={activeCompanyId}
        onSaveCompanies={handleSaveCompanies}
      />

      <CustomerModal
        isOpen={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
        customers={customers}
        onSaveCustomer={handleSaveCustomer}
        onDeleteCustomer={handleDeleteCustomer}
      />

      <ProductCatalogModal
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        products={products}
        onSaveProduct={handleSaveProduct}
        onDeleteProduct={handleDeleteProduct}
      />

      {convertDoc && (
        <ConvertDocumentModal
          isOpen={Boolean(convertDoc)}
          onClose={() => setConvertDoc(null)}
          sourceDoc={convertDoc}
          existingDocsCount={documents.length}
          onConvert={(newDoc) => {
            setDocuments((prev) => [newDoc, ...prev]);
            setSelectedDocId(newDoc.id);
            setViewMode('preview');
          }}
        />
      )}

      {/* Backup Import Preview Modal */}
      <BackupImportModal
        isOpen={Boolean(pendingImport)}
        payload={pendingImport}
        onConfirmMerge={handleConfirmImportMerge}
        onConfirmReplace={handleConfirmImportReplace}
        onCancel={() => setPendingImport(null)}
      />

      {/* Delete Document Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTargetDoc)}
        title="ยืนยันการลบเอกสาร"
        message={
          deleteTargetDoc
            ? `คุณต้องการลบเอกสารเลขที่ "${deleteTargetDoc.documentNumber}" (${deleteTargetDoc.customer?.name || 'ไม่ระบุลูกค้า'}) ใช่หรือไม่? การกระทำนี้จะไม่สามารถเรียกคืนข้อมูลได้`
            : ''
        }
        confirmText="ลบเอกสารนี้"
        cancelText="ยกเลิก"
        type="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetDoc(null)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-5 duration-200">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
              toastMessage.type === 'success'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-rose-600 text-white border-rose-700'
            }`}
          >
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}
