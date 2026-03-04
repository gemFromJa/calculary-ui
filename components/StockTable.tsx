"use client";

import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { useState, useRef, useEffect } from "react";
import {
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  TrendingUp,
  TrendingDown,
  MoreVertical,
} from "lucide-react";

export interface Stock {
  ticker: string;
  name: string;
  price: number;
  dayChange: number;
  marketCap: number;
  sector: string;
}

interface StockTableProps {
  data: Stock[];
  isLoading?: boolean;
  onTest?: (stock: Stock) => void;
  onWatch?: (stock: Stock) => void;
  onDetails?: (stock: Stock) => void;
}

function formatMarketCap(value: number): string {
  if (value >= 1_000_000_000_000)
    return `$${(value / 1_000_000_000_000).toFixed(2)}T`;
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  return `$${value.toLocaleString()}`;
}

function Tooltip({
  text,
  children,
}: {
  text: string;
  children: React.ReactNode;
}) {
  return (
    <span className="relative group inline-flex items-center gap-1">
      {children}
      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 hidden group-hover:block z-50 pointer-events-none">
        <span
          className="block bg-white text-[#707070] text-xs rounded-lg px-3 py-2 whitespace-nowrap"
          style={{
            boxShadow:
              "0 8px 24px rgba(0,0,0,0.10), 0 2px 8px rgba(0,0,0,0.07)",
          }}
        >
          {text}
        </span>
        <span
          className="block w-2.5 h-2.5 bg-white rotate-45 mx-auto -mt-1.5"
          style={{ boxShadow: "2px 2px 4px rgba(0,0,0,0.05)" }}
        />
      </span>
    </span>
  );
}

function DropdownMenu({
  stock,
  onTest,
  onWatch,
  onDetails,
}: {
  stock: Stock;
  onTest?: (s: Stock) => void;
  onWatch?: (s: Stock) => void;
  onDetails?: (s: Stock) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative flex justify-end">
      <button
        onClick={() => setOpen((v) => !v)}
        className="p-1.5 rounded-md text-[#d0d0d0] hover:text-[#909090] hover:bg-[#f5f5f5] transition-colors"
      >
        <MoreVertical size={15} />
      </button>
      {open && (
        <div
          className="absolute right-0 top-9 w-40 bg-white rounded-xl z-50 overflow-hidden"
          style={{
            boxShadow:
              "0 12px 40px rgba(0,0,0,0.10), 0 2px 10px rgba(0,0,0,0.06)",
          }}
        >
          {[
            { label: "Test", action: onTest },
            { label: "Watch", action: onWatch },
            { label: "Details", action: onDetails },
          ].map(({ label, action }, i, arr) => (
            <button
              key={label}
              onClick={() => {
                action?.(stock);
                setOpen(false);
              }}
              className={`w-full text-left px-4 py-2.5 text-sm text-[#707070] hover:bg-[#fafafa] hover:text-[#505050] transition-colors ${
                i < arr.length - 1 ? "border-b border-[#f2f2f2]" : ""
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SortIcon({ isSorted }: { isSorted: false | "asc" | "desc" }) {
  if (isSorted === "asc")
    return <ChevronUp size={12} className="text-[#a0a0a0]" />;
  if (isSorted === "desc")
    return <ChevronDown size={12} className="text-[#a0a0a0]" />;
  return <ChevronsUpDown size={12} className="text-[#d0d0d0]" />;
}

const DAY_CHANGE_TOOLTIP =
  "% Day: Percentage change in price from today's market open to current price";

export function StockTable({
  data,
  isLoading,
  onTest,
  onWatch,
  onDetails,
}: StockTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const columns: ColumnDef<Stock>[] = [
    {
      accessorKey: "ticker",
      header: "Ticker",
      cell: ({ getValue }) => (
        <span className="font-mono font-semibold text-[#505050] tracking-wider text-xs">
          {getValue<string>()}
        </span>
      ),
    },
    {
      accessorKey: "name",
      header: "Company",
      cell: ({ getValue }) => (
        <span className="text-[#707070] text-sm truncate max-w-[180px] block">
          {getValue<string>()}
        </span>
      ),
    },
    {
      accessorKey: "price",
      header: "Price",
      cell: ({ getValue }) => (
        <span className="font-mono text-[#505050] text-sm">
          ${getValue<number>().toFixed(2)}
        </span>
      ),
    },
    {
      accessorKey: "dayChange",
      header: () => (
        <Tooltip text={DAY_CHANGE_TOOLTIP}>
          <span className="cursor-help border-b border-dashed border-[#d0d0d0]">
            % Day
          </span>
        </Tooltip>
      ),
      cell: ({ getValue }) => {
        const val = getValue<number>();
        const isPos = val >= 0;
        return (
          <span
            className={`flex items-center gap-1 font-mono text-sm font-medium ${
              isPos ? "text-[#4caf82]" : "text-[#e07070]"
            }`}
          >
            {isPos ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {isPos ? "+" : ""}
            {val.toFixed(2)}%
          </span>
        );
      },
    },
    {
      accessorKey: "marketCap",
      header: "Market Cap",
      cell: ({ getValue }) => (
        <span className="font-mono text-[#909090] text-sm">
          {formatMarketCap(getValue<number>())}
        </span>
      ),
    },
    {
      accessorKey: "sector",
      header: "Sector",
      cell: ({ getValue }) => {
        const sector = getValue<string>();
        const colors: Record<string, string> = {
          Technology: "bg-[#eef4ff] text-[#6090c0]",
          Healthcare: "bg-[#eef8f3] text-[#5aaa7a]",
          Finance: "bg-[#fdf8ee] text-[#b09050]",
          Energy: "bg-[#fff4ee] text-[#c07850]",
          Consumer: "bg-[#f8eeff] text-[#9070b0]",
          Industrials: "bg-[#eef9ff] text-[#5090a0]",
        };
        const cls = colors[sector] ?? "bg-[#f5f5f5] text-[#909090]";
        return (
          <span className={`text-xs px-2.5 py-1 rounded-full ${cls}`}>
            {sector}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => (
        <DropdownMenu
          stock={row.original}
          onTest={onTest}
          onWatch={onWatch}
          onDetails={onDetails}
        />
      ),
    },
  ];

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div
      className="w-full overflow-x-auto rounded-2xl bg-white"
      style={{
        boxShadow: "0 4px 24px rgba(0,0,0,0.07), 0 1px 6px rgba(0,0,0,0.04)",
      }}
    >
      <table className="w-full border-collapse">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id} className="border-b border-[#f0f0f0]">
              {hg.headers.map((header) => (
                <th
                  key={header.id}
                  onClick={header.column.getToggleSortingHandler()}
                  className={`px-5 py-3.5 text-left text-xs uppercase tracking-widest text-[#b0b0b0] font-medium select-none ${
                    header.column.getCanSort()
                      ? "cursor-pointer hover:text-[#909090] transition-colors"
                      : ""
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext()
                    )}
                    {header.column.getCanSort() && (
                      <SortIcon isSorted={header.column.getIsSorted()} />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} className="border-b border-[#fafafa] animate-pulse">
                  {columns.map((_, j) => (
                    <td key={j} className="px-5 py-4">
                      <div className="h-3.5 bg-[#f5f5f5] rounded-full w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            : table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[#fafafa] last:border-0 hover:bg-[#fdfdfd] transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-5 py-3.5">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {!isLoading && data.length === 0 && (
        <div className="py-16 text-center text-[#c0c0c0] text-sm">
          No stocks found.
        </div>
      )}
    </div>
  );
}
