import { useMutation } from '@apollo/client'

export function Trang() {
  const [luu] = useMutation(SAVE)
  async function bam() {
    await luu({ variables: { id: 1 } })
    push('success', 'Đã lưu')
  }
  return <button onClick={bam}>Lưu</button>
}
