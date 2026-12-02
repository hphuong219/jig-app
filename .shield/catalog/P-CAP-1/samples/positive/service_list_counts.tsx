export function Trang() {
  const { data } = useQuery<{ services: { total: number; items: S[] } }>(SERVICES, {
    variables: { limit: 500, offset: 0 },
  })
  const allItems = data?.services.items ?? []
  return <StatCard value={allItems.filter((s) => s.status === 'published').length} />
}
