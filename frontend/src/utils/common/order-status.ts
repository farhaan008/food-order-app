export const getOrderStatusClass = (
  status: string,
  variant: 'light' | 'dark' | 'dashboard' = 'light',
): string => {
  switch (status.toLowerCase()) {
    case 'confirmed':
    case 'order placed':
    case 'queued':
    case 'new':
      if (variant === 'dashboard') return 'bg-blue-500'
      return variant === 'dark' ? 'bg-blue-900 text-blue-300' : 'bg-blue-100 text-blue-800'
    case 'preparing':
      if (variant === 'dashboard') return 'bg-amber-500'
      return variant === 'dark' ? 'bg-amber-900 text-amber-300' : 'bg-amber-100 text-amber-800'
    case 'ready':
      if (variant === 'dashboard') return 'bg-green-500'
      return variant === 'dark' ? 'bg-green-900 text-green-300' : 'bg-green-100 text-green-800'
    case 'served':
      if (variant === 'dashboard') return 'bg-slate-400'
      return variant === 'dark' ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-700'
    default:
      if (variant === 'dashboard') return 'bg-gray-400'
      return variant === 'dark' ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-700'
  }
}

export const getOrderStatusLabel = (status: string): string => {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'Order Placed'
    case 'preparing':
      return 'Preparing'
    case 'ready':
      return 'Ready'
    case 'served':
      return 'Served'
    default:
      return status
  }
}
