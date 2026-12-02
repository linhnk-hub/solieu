import React, { useState } from 'react';
import { Calendar, FileSpreadsheet, FolderOpen } from 'lucide-react';
import {
  buildTomTatFromDetailRows,
  DailySldhSnapshot,
  exportTwoSheetSldhWorkbook,
  getInitialSnapshots,
  PERIOD_MODE_LABELS,
  ReportingPeriodMode,
  TomTatRow,
} from './utils/sldhParserAndAggregator';
import { ExecutiveOverview } from './components/ExecutiveOverview';
import { DetailedOperationsTable } from './components/DetailedOperationsTable';
import { FinancialPlanningAdvisory } from './components/FinancialPlanningAdvisory';
import { SolieuSyncCenter } from './components/SolieuSyncCenter';

type ActiveTab = 'TOMTAT' | 'CHITIET' | 'PLANNING' | 'SOLIEU_SYNC';

export default function App() {
  const [snapshots, setSnapshots] = useState<DailySldhSnapshot[]>(() =>
    getInitialSnapshots()
  );
  const [activeSnapshotId, setActiveSnapshotId] = useState<string>('sldh-301126');
  const [activeTab, setActiveTab] = useState<ActiveTab>('TOMTAT');
  const [periodMode, setPeriodMode] = useState<ReportingPeriodMode>('NGAY');
  const [highlightedCode, setHighlightedCode] = useState<string | null>(null);

  // Sync schedule settings
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);
  const [autoSyncTime, setAutoSyncTime] = useState<string>('07:30');
  const [driveFolderPath, setDriveFolderPath] = useState<string>(
    'agribank4711@gmail.com / My Drive / SOLIEU'
  );

  const activeSnapshot =
    snapshots.find((s) => s.id === activeSnapshotId) || snapshots[0];

  const handleSelectSnapshot = (snap: DailySldhSnapshot) => {
    setSnapshots((prev) => {
      const exists = prev.some((s) => s.id === snap.id);
      return exists ? prev.map((s) => (s.id === snap.id ? snap : s)) : [snap, ...prev];
    });
    setActiveSnapshotId(snap.id);
  };

  const handleUploadSnapshotSuccess = (newSnap: DailySldhSnapshot) => {
    setSnapshots((prev) => [newSnap, ...prev]);
    setActiveSnapshotId(newSnap.id);
    setActiveTab('TOMTAT');
  };

  const handleUpdateTomTatRow = (updatedRow: TomTatRow) => {
    setSnapshots((prev) =>
      prev.map((snap) => {
        if (snap.id !== activeSnapshot.id) return snap;
        return {
          ...snap,
          tomTatRows: snap.tomTatRows.map((r) =>
            r.id === updatedRow.id ? updatedRow : r
          ),
        };
      })
    );
  };

  const handleUpdateDetailRow = (
    rowIndex: number,
    newKsValue: number,
    newKsText: string
  ) => {
    setSnapshots((prev) =>
      prev.map((snap) => {
        if (snap.id !== activeSnapshot.id) return snap;
        const updatedDetails = snap.detailRows.map((r) =>
          r.rowIndex === rowIndex
            ? { ...r, khanhSon: newKsValue, khanhSonText: newKsText }
            : r
        );
        return {
          ...snap,
          detailRows: updatedDetails,
          tomTatRows: buildTomTatFromDetailRows(updatedDetails),
        };
      })
    );
  };

  const handleJumpToDetailCode = (code: string) => {
    setHighlightedCode(code);
    setActiveTab('CHITIET');
  };

  const handleExportExcel = () => {
    exportTwoSheetSldhWorkbook(activeSnapshot, periodMode, snapshots);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-neutral-900">
      {/* Strict 3-Zone Top Bar Contract with Agribank Burgundy Identity */}
      <header className="bg-[#A61C3C] text-white border-b border-[#8C1531]">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#tomtat"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('TOMTAT');
            }}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-display"
          >
            Agribank Khánh Sơn
          </a>

          {/* Zone 2: 4 clean single-line text navigation links */}
          <nav className="flex items-center gap-6 text-sm font-medium text-white/90 overflow-x-auto">
            <a
              href="#tomtat"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('TOMTAT');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'TOMTAT'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Tổng quan
            </a>
            <a
              href="#chitiet"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('CHITIET');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'CHITIET'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Chi tiết
            </a>
            <a
              href="#planning"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('PLANNING');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'PLANNING'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Phân tích & Kế hoạch
            </a>
            <a
              href="#solieu"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('SOLIEU_SYNC');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'SOLIEU_SYNC'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Dữ liệu
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2 text-xs font-semibold text-[#A61C3C] bg-white hover:bg-neutral-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xuất file
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Sub-Toolbar below the Top Bar */}
      <div className="bg-white border-b border-neutral-200">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-neutral-600">
            <span className="flex items-center gap-1.5 font-medium text-neutral-800">
              <FolderOpen className="w-3.5 h-3.5 text-[#0E7C47]" />
              <span className="font-mono">{driveFolderPath}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#A61C3C]" />
              <span>File nguồn:</span>
              <strong className="font-mono text-neutral-900">{activeSnapshot.fileName}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Kỳ tổng hợp:{' '}
              <strong className="text-[#0E7C47]">{PERIOD_MODE_LABELS[periodMode]}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-neutral-500 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Ngày số liệu:</span>
            </span>
            <select
              value={activeSnapshot.id}
              onChange={(e) => {
                const found = snapshots.find((s) => s.id === e.target.value);
                if (found) setActiveSnapshotId(found.id);
              }}
              className="px-2.5 py-1 text-xs font-mono bg-[#F8F9FA] border border-neutral-300 rounded-md text-neutral-900 cursor-pointer"
            >
              {snapshots.map((snap) => (
                <option key={snap.id} value={snap.id}>
                  {snap.reportDate} — {snap.fileName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setActiveTab('SOLIEU_SYNC')}
              className="px-2.5 py-1 text-xs font-medium text-[#A61C3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nạp file SLDH mới
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container (1440px Desktop Baseline) */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8">
        {activeTab === 'TOMTAT' && (
          <ExecutiveOverview
            snapshot={activeSnapshot}
            allSnapshots={snapshots}
            periodMode={periodMode}
            onChangePeriodMode={setPeriodMode}
            onUpdateTomTatRow={handleUpdateTomTatRow}
            onJumpToDetailCode={handleJumpToDetailCode}
            onOpenSyncTab={() => setActiveTab('SOLIEU_SYNC')}
            onExportExcel={handleExportExcel}
          />
        )}

        {activeTab === 'CHITIET' && (
          <DetailedOperationsTable
            snapshot={activeSnapshot}
            allSnapshots={snapshots}
            periodMode={periodMode}
            highlightedCode={highlightedCode}
            onClearHighlight={() => setHighlightedCode(null)}
            onUpdateDetailRow={handleUpdateDetailRow}
            onExportExcel={handleExportExcel}
          />
        )}

        {activeTab === 'PLANNING' && (
          <FinancialPlanningAdvisory snapshot={activeSnapshot} />
        )}

        {activeTab === 'SOLIEU_SYNC' && (
          <SolieuSyncCenter
            snapshots={snapshots}
            activeSnapshotId={activeSnapshot.id}
            autoSyncEnabled={autoSyncEnabled}
            autoSyncTime={autoSyncTime}
            driveFolderPath={driveFolderPath}
            onSelectSnapshot={handleSelectSnapshot}
            onUploadSnapshotSuccess={handleUploadSnapshotSuccess}
            onUpdateSyncSettings={(enabled, time, path) => {
              setAutoSyncEnabled(enabled);
              setAutoSyncTime(time);
              setDriveFolderPath(path);
            }}
            onExportTwoSheetExcel={handleExportExcel}
          />
        )}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="bg-white border-t border-neutral-200 mt-12">
        <div className="max-w-[1440px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
          <div>
            Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam (Agribank) · Chi nhánh Khánh Sơn
            (4711) · Báo cáo Số liệu Điều hành (Sheet <span className="font-mono">tomtat</span> &
            Sheet <span className="font-mono">chi tiết</span>)
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleExportExcel}
              className="hover:text-[#A61C3C] transition-colors cursor-pointer"
            >
              Xuất file Excel 2 Sheet (tomtat & chi tiết)
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
