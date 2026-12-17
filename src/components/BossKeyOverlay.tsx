import React from 'react';
import { CheckCircle2, FileSpreadsheet, Filter, Search } from 'lucide-react';

interface BossKeyOverlayProps {
  open: boolean;
  onExit: () => void;
}

const MOCK_ROWS = [
  { id: 'NV-101', task: 'Đối soát công nợ tháng hiện tại', owner: 'Phòng Kế toán', status: 'Hoàn tất', progress: '100%', due: 'Hôm nay' },
  { id: 'NV-102', task: 'Tổng hợp báo cáo vận hành tuần 48', owner: 'Ban Điều hành', status: 'Đang rà soát', progress: '85%', due: 'Ngày mai' },
  { id: 'NV-103', task: 'Kiểm tra chỉ số SLA hệ thống nội bộ', owner: 'Kỹ thuật', status: 'Đang xử lý', progress: '68%', due: 'Thứ 6' },
  { id: 'NV-104', task: 'Chuẩn bị tài liệu họp giao ban quý', owner: 'Hành chính', status: 'Đang xử lý', progress: '54%', due: 'Tuần tới' },
  { id: 'NV-105', task: 'Rà soát ngân sách truyền thông quý mới', owner: 'Kinh doanh', status: 'Chờ duyệt', progress: '90%', due: 'Thứ 6' },
  { id: 'NV-106', task: 'Cập nhật quy trình chăm sóc khách hàng B2B', owner: 'CSKH', status: 'Hoàn tất', progress: '100%', due: 'Hôm qua' },
];

export const BossKeyOverlay: React.FC<BossKeyOverlayProps> = ({ open, onExit }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 text-slate-900 flex flex-col select-none">
      {/* Neutral Office Spreadsheet Header */}
      <header className="h-12 px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-800 leading-tight">
              Bao_cao_tien_do_cong_viec_Q4.xlsx
            </p>
            <p className="text-[10px] text-slate-400">Đã lưu tự động · Chế độ xem nội bộ</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs">
            <Search className="w-3.5 h-3.5" />
            <span>Tìm kiếm mục công việc...</span>
          </div>
          <button
            type="button"
            onDoubleClick={onExit}
            title="Nhấn Alt + B (hoặc nhấp đúp vào đây) để quay lại trình duyệt"
            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium"
          >
            Đã đồng bộ
          </button>
        </div>
      </header>

      {/* Neutral Metrics Strip */}
      <div className="max-w-5xl w-full mx-auto px-6 py-6 space-y-5 flex-1 overflow-y-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <p className="text-[11px] text-slate-500">Hạng mục đúng tiến độ</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">92.4%</p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <p className="text-[11px] text-slate-500">Đầu việc hoàn tất trong tuần</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">18 / 22</p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <p className="text-[11px] text-slate-500">Hạn bàn giao gần nhất</p>
            <p className="text-2xl font-semibold text-emerald-700 mt-1">Thứ 6 · 17:00</p>
          </div>
        </div>

        {/* Neutral Table */}
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Danh sách theo dõi tiến độ</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Filter className="w-3 h-3" /> Tất cả bộ phận
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <th className="py-2.5 px-4 font-medium">Mã</th>
                  <th className="py-2.5 px-4 font-medium">Nội dung công việc</th>
                  <th className="py-2.5 px-4 font-medium">Phụ trách</th>
                  <th className="py-2.5 px-4 font-medium">Trạng thái</th>
                  <th className="py-2.5 px-4 font-medium">Tiến độ</th>
                  <th className="py-2.5 px-4 font-medium">Thời hạn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {MOCK_ROWS.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-500">{r.id}</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{r.task}</td>
                    <td className="py-3 px-4 text-slate-600">{r.owner}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px]">
                        {r.status === 'Hoàn tất' && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{r.progress}</td>
                    <td className="py-3 px-4 text-slate-500">{r.due}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Ultra-subtle footer hint */}
      <footer className="h-7 px-4 bg-white border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-400">
        <span>Trang tính 1 · Sẵn sàng</span>
        <button type="button" onClick={onExit} className="hover:text-slate-600">
          Alt + B để trở lại
        </button>
      </footer>
    </div>
  );
};
