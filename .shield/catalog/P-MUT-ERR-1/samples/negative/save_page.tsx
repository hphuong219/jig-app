import { useMutation } from '@apollo/client'

export function Trang() {
  const [luu] = useMutation(SAVE)
  const [xoa, { error }] = useMutation(DELETE)
  const [go] = useMutation(DROP, { onError: (e) => push('error', e.message) })

  async function act(fn: () => Promise<unknown>, ok: string) {
    try { await fn(); push('success', ok) } catch (e) { push('error', String(e)) }
  }
  function bam() {
    void act(() => luu({ variables: { id: 1 } }), 'Đã lưu')
    void xoa({ variables: { id: 2 } })
    void go({ variables: { id: 3 } })
  }
  async function truc_tiep() {
    try { await luu({ variables: { id: 9 } }) } catch { /* có */ }
  }
  return <button onClick={bam}>Lưu</button>
}
