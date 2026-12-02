// Chép từ admin-console-web/src/lib/sidebar-counts.ts:44 (snapshot cfm-clean): hook đếm không lấy error.
export function useSidebarCounts() {
  const { data } = useQuery<{
    counts: { pending: number; overdue: number };
  }>(SIDEBAR_COUNTS, { pollInterval: 30_000 });
  return data?.counts ?? { pending: 0, overdue: 0 };
}
