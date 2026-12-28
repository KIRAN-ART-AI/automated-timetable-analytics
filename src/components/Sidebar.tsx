import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Database,
  Grid3x3,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types/timetable';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  clashCount: number;
  unplacedCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  description: string;
  icon: typeof BarChart3;
}> = [
  {
    id: 'overview',
    label: 'Overview Charts',
    description: 'Metrics & distributions',
    icon: BarChart3,
  },
  {
    id: 'timetable',
    label: 'Timetable View',
    description: 'Class, faculty & room grids',
    icon: CalendarDays,
  },
  {
    id: 'heatmap',
    label: 'Occupancy Heatmap',
    description: 'Day × period slot density',
    icon: Grid3x3,
  },
  {
    id: 'data',
    label: 'Data Management',
    description: 'Faculty, subjects & rooms',
    icon: Database,
  },
  {
    id: 'benchmark',
    label: 'Benchmarks & Refs',
    description: 'Scale tests & literature',
    icon: BookOpen,
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  clashCount,
  unplacedCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (id: ActiveTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className="text-left whitespace-nowrap shrink-0"
          >
            <span className="font-display text-base font-bold tracking-tight text-slate-900">
              Timetable Analytics
            </span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showIssueCount =
              item.id === 'timetable' && (clashCount > 0 || unplacedCount > 0);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-blue-700' : 'text-slate-500 group-hover:text-slate-700'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium whitespace-nowrap">
                      {item.label}
                    </span>
                    {showIssueCount && (
                      <span className="font-mono text-xs font-medium text-red-600 tabular-nums">
                        {clashCount + unplacedCount}
                      </span>
                    )}
                  </div>
                  <p
                    className={`truncate text-xs ${
                      active ? 'text-blue-600/80' : 'text-slate-500'
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
          <p className="font-medium text-slate-800">Ramachandra College of Engg.</p>
          <p className="mt-0.5">Dept. of CSE · Autonomous</p>
          <p className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
            23ME1A0542 · Kiran Teja M.
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Mentor: Ms. P. Anusha</p>
        </div>
      </aside>
    </>
  );
}
