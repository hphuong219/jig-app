// Chép từ admin-console-web/src/pages/ServiceListPage.tsx:47: có error.
export function ServiceListPage() {
  const { data, loading, error, refetch } = useQuery<{ services: Service[] }>(SERVICES);
  if (error) return <ErrorState error={error} retry={refetch} />;
  return <List items={data?.services ?? []} loading={loading} />;
}
