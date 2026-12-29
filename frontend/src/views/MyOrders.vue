<template>
  <div class="bg-white py-1 border-b border-gray-300 w-full">
    <div class="w-full lg:w-[80%] px-4 lg:px-0 mx-auto">
      <div class="flex gap-2 p-4">
        <router-link to="/" class="-ml-3" aria-label="Back to menu">
          <svg fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
        </router-link>
        My Orders
      </div>
    </div>
  </div>

  <main class="w-full lg:w-[80%] px-4 lg:px-0 mx-auto py-6">
    <p v-if="loading" class="py-12 text-center text-gray-600">Loading your orders...</p>
    <div v-else-if="error" class="py-12 text-center text-red-700" role="alert">{{ error }}</div>
    <div v-else-if="customers.length === 0 || !orderCount" class="py-12 text-center text-gray-600">
      You don't have any orders yet.
    </div>

    <div v-else class="flex flex-col gap-6">
      <section v-for="customer in customers" :key="customer.userId" class="flex flex-col gap-6">
        <h1 class="text-xl font-bold text-gray-900">{{ customer.name }}</h1>

        <article
          v-for="order in customer.orders"
          :key="order.order_id"
          class="flex flex-col gap-4 md:flex-row"
        >
          <div class="w-full md:w-[65%] rounded-lg border border-gray-200 bg-white p-4">
            <div class="flex items-center justify-between border-b border-gray-200 pb-3">
              <h2 class="font-semibold">Order #{{ order.order_id }}</h2>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="rounded-full px-3 py-1 text-sm capitalize font-bold"
                  :class="getOrderStatusClass(order.order_status)"
                >
                  {{ getOrderStatusLabel(order.order_status) }}
                </span>
                <span
                  class="rounded-full px-3 py-1 text-sm font-bold"
                  :class="order.payment_status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'"
                >
                  {{ order.payment_status === 'paid' ? 'Paid' : 'Payment Pending' }}
                </span>
              </div>
            </div>

            <div v-if="order.items.length" class="divide-y divide-gray-200">
              <div v-for="(item, index) in order.items" :key="`${item.id}-${index}`" class="flex justify-between gap-4 py-4">
                <div>
                  <p class="font-medium text-gray-900">
                    {{ item.item_name }}<span v-if="item.item_size" class="text-gray-600"> - {{ item.item_size }}</span>
                  </p>
                  <p class="mt-1 text-sm text-gray-600">₹ {{ formatPrice(item.item_price) }} each</p>
                </div>
                <div class="shrink-0 text-right">
                  <p class="text-sm text-gray-600">Qty: {{ item.quantity }}</p>
                  <p class="mt-1 font-medium text-gray-900">₹ {{ formatPrice(item.item_price * item.quantity) }}</p>
                </div>
              </div>
            </div>
            <p v-else class="py-4 text-sm text-gray-600">No items listed for this order.</p>
          </div>

          <aside class="w-full md:w-[35%] rounded-lg border border-gray-200 bg-white p-4">
            <h2 class="border-b border-gray-200 pb-3 font-semibold">Bill Details</h2>
            <div class="flex justify-between gap-3 py-4 text-sm text-gray-600">
              <span>Items total</span>
              <span>₹ {{ formatPrice(getOrderTotal(order)) }}</span>
            </div>
            <div class="flex justify-between border-t border-gray-200 pt-4 font-semibold text-gray-900">
              <span>Total</span>
              <span>₹ {{ formatPrice(getOrderTotal(order)) }}</span>
            </div>
          </aside>
        </article>

        <aside
          v-if="customer.orders.length > 1"
          class="ml-auto w-full rounded-lg border border-gray-200 bg-white p-4 md:w-[35%]"
        >
          <h2 class="border-b border-gray-200 pb-3 font-semibold">All Orders Bill</h2>
          <div class="flex justify-between gap-3 py-4 text-sm text-gray-600">
            <span>{{ customer.orders.length }} orders total</span>
            <span>₹ {{ formatPrice(getCustomerTotal(customer)) }}</span>
          </div>
          <div class="flex justify-between border-t border-gray-200 pt-4 font-semibold text-gray-900">
            <span>Grand total</span>
            <span>₹ {{ formatPrice(getCustomerTotal(customer)) }}</span>
          </div>
        </aside>
      </section>
    </div>
  </main>
</template>

<script lang="ts">
import { defineComponent, onMounted, onUnmounted, ref } from 'vue'
import { COREAPI } from '@/services'
import type { CustomerOrderHistory, CustomerOrderHistoryOrder } from '@/types/fos'
import { getOrderStatusClass, getOrderStatusLabel } from '@/utils/common/order-status'
import { io } from 'socket.io-client'

interface OrderStatusUpdate {
  orderId?: string | number
  order_id?: string | number
  status?: string
  order_status?: string
  payment_status?: string
}

export default defineComponent({
  name: 'MyOrders',
  setup() {
    const socket = io(import.meta.env.VITE_API_URL)
    const customers = ref<CustomerOrderHistory[]>([])
    const loading = ref(true)
    const error = ref('')
    const orderCount = ref(0)
    const fetchOrders = async () => {
      try {
        const response = await COREAPI.getMyOrders()
        customers.value = response.data
        orderCount.value = response.data.reduce((count, customer) => count + customer.orders.length, 0)
      } catch (requestError) {
        console.error('Failed to fetch customer orders:', requestError)
        error.value = 'Unable to load your orders. Please try again.'
      } finally {
        loading.value = false
      }
    }

    const getOrderTotal = (order: CustomerOrderHistoryOrder) =>
      order.items.reduce((total, item) => total + item.item_price * item.quantity, 0)

    const getCustomerTotal = (customer: CustomerOrderHistory) =>
      customer.orders.reduce((total, order) => total + getOrderTotal(order), 0)

    const formatPrice = (price: number) =>
      new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(price)

    const handleOrderUpdate = (update: OrderStatusUpdate) => {
      const orderId = update.order_id ?? update.orderId
      const status = update.order_status ?? update.status
      const paymentStatus = update.payment_status
      if (orderId === undefined || (!status && !paymentStatus)) return

      for (const customer of customers.value) {
        const order = customer.orders.find((entry) => Number(entry.order_id) === Number(orderId))
        if (order) {
          if (status) order.order_status = status
          if (paymentStatus) order.payment_status = paymentStatus
          break
        }
      }
    }

    onMounted(() => {
      socket.on('order_update', handleOrderUpdate)
      void fetchOrders()
    })

    onUnmounted(() => {
      socket.off('order_update', handleOrderUpdate)
      socket.disconnect()
    })

    return {
      customers,
      loading,
      error,
      orderCount,
      getOrderTotal,
      getCustomerTotal,
      formatPrice,
      getOrderStatusClass,
      getOrderStatusLabel,
    }
  },
})
</script>
