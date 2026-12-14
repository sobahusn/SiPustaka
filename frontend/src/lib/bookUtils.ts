export function getShortBookTitle(title: string): string {
  const lower = title.toLowerCase()
  if (lower.includes('pmbok')) return 'PMBOK'
  if (lower.startsWith('management information systems')) return 'MIS'
  if (lower.startsWith('designing data-intensive')) return 'Data-Intensive'
  if (lower.startsWith('fundamentals of database')) return 'Database Systems'
  if (lower.startsWith('systems analysis')) return 'Systems Analysis'
  if (lower.startsWith('the lean startup')) return 'Lean Startup'

  const base = title.split(':')[0].trim()
  const words = base.split(/\s+/)
  return words.slice(0, 2).join(' ')
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function getBookCoverTint(index: number): string {
  const tints = ['bg-[#8EA8E5]', 'bg-[#B5C7F2]', 'bg-[#DCE5F9]', 'bg-[#9AB0E6]']
  return tints[index % tints.length]
}
