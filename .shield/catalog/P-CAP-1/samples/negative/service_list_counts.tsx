export function Trang() {
  const { data } = useQuery<{ services: { total: number; items: S[] } }>(SERVICES, {
    variables: { limit: 500, offset: 0 },
  })
  const allItems = data?.services.items ?? []
  const total = data?.services.total ?? 0
  const biCat = total > allItems.length
  if (allItems.length === 0) return <Empty />
  return <StatCard value={total} note={biCat ? 'đã cắt' : ''} />
}
