<template>
  <div class="min-h-screen bg-gray-900 px-3 text-gray-100">
    <main class="mx-auto flex w-full max-w-7xl flex-col gap-5 py-5">
      <header class="flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3">
        <h1 class="text-2xl font-bold">RR Cafe</h1>
        <div class="text-right">
          <h2 class="text-lg">Billing Counter</h2>
          <p class="text-xs text-gray-400">Orders grouped by customer</p>
        </div>
      </header>

      <p v-if="paymentError" class="text-center text-red-300" role="alert">{{ paymentError }}</p>
      <p v-if="loading" class="py-12 text-center text-gray-300">Loading orders...</p>
      <p v-else-if="error" class="py-12 text-center text-red-300" role="alert">{{ error }}</p>
      <p v-else-if="!customers.length" class="py-12 text-center text-gray-300">There are no orders.</p>

      <section v-else class="flex flex-col gap-5">
        <article
          v-for="customer in customers"
          :key="customer.userId"
          class="overflow-hidden rounded-lg border border-gray-700 bg-gray-800"
        >
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-gray-700 px-5 py-4">
            <div>
              <h2 class="text-lg font-bold text-white">{{ customer.name }}</h2>
              <p v-if="customer.mobile" class="text-sm text-gray-400">{{ customer.mobile }}</p>
            </div>
            <div class="text-sm text-gray-300">
              {{ customer.orders.length }} {{ customer.orders.length === 1 ? 'order' : 'orders' }}
            </div>
          </header>

          <div class="flex flex-col divide-y divide-gray-700">
            <section v-for="order in customer.orders" :key="order.order_id" class="p-4 sm:p-5">
              <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 class="font-semibold text-white">Order #{{ order.order_id }}</h3>
                  <time class="mt-1 block text-xs text-gray-400">{{ formatDate(order.created_at) }}</time>
                </div>
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="inline-flex items-center gap-2 rounded-full border border-emerald-500/50 bg-emerald-900/70 px-4 py-2 capitalize text-emerald-200">
                    <svg aria-hidden="true" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <circle cx="12" cy="12" r="9" />
                      <path stroke-linecap="round" stroke-linejoin="round" d="m8 12 2.5 2.5L16 9" />
                    </svg>
                    {{ order.order_status }}
                  </span>
                  <span
                    class="inline-flex items-center gap-2 rounded-full border px-4 py-2"
                    :class="order.payment_status === 'paid'
                      ? 'border-emerald-500/50 bg-emerald-900/70 text-emerald-200'
                      : 'border-amber-500/60 bg-amber-900/70 text-amber-200'"
                  >
                    <svg aria-hidden="true" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path stroke-linecap="round" d="M3 10h18" />
                      <circle cx="16.5" cy="15" r="1" />
                    </svg>
                    {{ order.payment_status === 'paid' ? 'Paid' : 'Pending Payment' }}
                  </span>
                  <span v-if="order.payment_status !== 'paid'" aria-hidden="true" class="mx-1 hidden h-8 w-px bg-gray-600 sm:block" />
                  <button
                    v-if="order.payment_status !== 'paid'"
                    type="button"
                    class="inline-flex items-center gap-2 rounded-full border border-blue-500/60 bg-blue-500 px-6 py-2 font-semibold text-white shadow-sm transition-colors hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
                    :disabled="updatingPaymentOrderId !== null"
                    @click="markOrderPaymentAsPaid(order)"
                  >
                    <svg aria-hidden="true" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="m5 12 4 4L19 6" />
                    </svg>
                    {{ updatingPaymentOrderId === order.order_id ? 'Updating...' : 'Mark as Paid' }}
                  </button>
                </div>
              </div>

              <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
                <div class="overflow-x-auto">
                  <table class="w-full text-left text-sm text-gray-200">
                    <thead class="bg-gray-900 text-xs uppercase text-gray-400">
                      <tr>
                        <th class="rounded-s-md px-3 py-2">Item</th>
                        <th class="px-3 py-2 text-right">Price</th>
                        <th class="px-3 py-2 text-right">Qty</th>
                        <th class="rounded-e-md px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-700">
                      <tr v-for="(item, index) in order.items" :key="`${item.id}-${index}`">
                        <td class="px-3 py-3">
                          {{ item.item_name }}<span v-if="item.item_size" class="text-gray-400"> - {{ item.item_size }}</span>
                        </td>
                        <td class="px-3 py-3 text-right">₹ {{ formatPrice(item.item_price) }}</td>
                        <td class="px-3 py-3 text-right">{{ item.quantity }}</td>
                        <td class="px-3 py-3 text-right font-medium text-white">
                          ₹ {{ formatPrice(item.item_price * item.quantity) }}
                        </td>
                      </tr>
                      <tr v-if="!order.items.length">
                        <td colspan="4" class="px-3 py-4 text-center text-gray-400">No items for this order.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <aside class="rounded-md border border-gray-700 bg-gray-900 p-4">
                  <h4 class="border-b border-gray-700 pb-3 font-semibold">Bill Details</h4>
                  <div class="flex justify-between gap-3 py-4 text-sm text-gray-300">
                    <span>Items total</span>
                    <span>₹ {{ formatPrice(getOrderTotal(order)) }}</span>
                  </div>
                  <div class="flex justify-between border-t border-gray-700 pt-4 font-bold text-white">
                    <span>Total</span>
                    <span>₹ {{ formatPrice(getOrderTotal(order)) }}</span>
                  </div>
                </aside>
              </div>
            </section>
          </div>

          <footer class="flex justify-between border-t border-gray-700 bg-gray-900 px-5 py-3 font-semibold text-white">
            <span>Customer total</span>
            <span>₹ {{ formatPrice(getCustomerTotal(customer)) }}</span>
          </footer>
        </article>
      </section>
    </main>
  </div>
</template>

<script lang="ts">
import { defineComponent, onMounted, onUnmounted, ref } from 'vue'
import { io } from 'socket.io-client'
import { COREAPI } from '@/services'
import type { CounterDashboardCustomer, CounterOrder } from '@/types/fos'

export default defineComponent({
  name: 'CounterDashboard',
  setup() {
    const socket = io(import.meta.env.VITE_API_URL)
    const customers = ref<CounterDashboardCustomer[]>([])
    const loading = ref(true)
    const error = ref('')
    const paymentError = ref('')
    const updatingPaymentOrderId = ref<number | null>(null)

    const fetchOrders = async () => {
      try {
        const response = await COREAPI.getCounterDashboard()
        customers.value = response.data
          .map((customer) => ({
            ...customer,
            orders: customer.orders.filter((order) => order.order_status !== 'cancelled'),
          }))
          .filter((customer) => customer.orders.length > 0)
        error.value = ''
      } catch (requestError) {
        console.error('Failed to fetch counter dashboard orders:', requestError)
        error.value = 'Unable to load orders. Please try again.'
      } finally {
        loading.value = false
      }
    }

    const markOrderPaymentAsPaid = async (order: CounterOrder) => {
      if (updatingPaymentOrderId.value !== null || order.payment_status === 'paid') return

      updatingPaymentOrderId.value = order.order_id
      paymentError.value = ''

      try {
        const response = await COREAPI.markOrderPaymentAsPaid(order.order_id)
        if (response.statusCode !== 200) {
          throw new Error(response.message || 'Unable to mark payment as paid.')
        }
        order.payment_status = 'paid'
      } catch (requestError) {
        console.error('Failed to mark order payment as paid:', requestError)
        paymentError.value = 'Unable to mark payment as paid. Please try again.'
      } finally {
        updatingPaymentOrderId.value = null
      }
    }

    const getOrderTotal = (order: CounterOrder) =>
      order.items.reduce((total, item) => total + item.item_price * item.quantity, 0)

    const getCustomerTotal = (customer: CounterDashboardCustomer) =>
      customer.orders.reduce((total, order) => total + getOrderTotal(order), 0)

    const formatPrice = (price: number) =>
      new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(price)

    const formatDate = (date: string) => new Date(date.replace(' ', 'T')).toLocaleString('en-IN')

    onMounted(() => {
      socket.on('order_update', fetchOrders)
      void fetchOrders()
    })

    onUnmounted(() => {
      socket.off('order_update', fetchOrders)
      socket.disconnect()
    })

    return {
      customers,
      loading,
      error,
      paymentError,
      updatingPaymentOrderId,
      markOrderPaymentAsPaid,
      getOrderTotal,
      getCustomerTotal,
      formatPrice,
      formatDate,
    }
  },
})
</script>
