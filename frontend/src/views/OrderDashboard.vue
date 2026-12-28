<template>
  <main class="min-h-screen bg-slate-900 p-4 text-slate-100 sm:p-6">
    <h1 class="sr-only">Order Dashboard</h1>
    <div class="overflow-x-auto">
      <table class="w-full min-w-[640px] table-fixed border-separate border-spacing-0 text-left">
        <thead class="bg-slate-800 text-lg font-semibold capitalize tracking-wide text-slate-100">
          <tr>
            <th scope="col" class="w-[17%] rounded-l-xl px-4 py-4 sm:px-5">Order ID</th>
            <th scope="col" class="w-[28%] px-4 py-4 sm:px-5">Customer Name</th>
            <th scope="col" class="w-[30%] px-4 py-4 sm:px-5">Order Status</th>
            <th scope="col" class="rounded-r-xl px-4 py-4 sm:px-5">Created Time</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in customersOrder"
            :key="item.order_id"
            class="text-slate-100 text-lg"
          >
            <th scope="row" class="border-b border-slate-700/70 px-4 py-7 font-normal sm:px-5">
              {{ item.order_id }}
            </th>
            <td class="border-b border-slate-700/70 px-4 py-7 sm:px-5">
              {{ item.customer_name }}
            </td>
            <td class="border-b border-slate-700/70 px-4 py-7 sm:px-5">
              <span class="inline-flex items-center gap-4 text-md text-slate-100">
                <span
                  aria-hidden="true"
                  class="h-4 w-4 shrink-0 rounded-full"
                  :class="getOrderStatusClass(item.order_status, 'dashboard')"
                />
                {{ getOrderStatusLabel(item.order_status) }}
              </span>
            </td>
            <td class="border-b border-slate-700/70 px-4 py-7 sm:px-5">
              {{ formatTo12HourTime(item.created_at) }}
            </td>
          </tr>
          <tr v-if="!customersOrder.length">
            <td colspan="4" class="py-12 text-center text-slate-400">
              There are no orders today
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</template>
<script lang="ts">
import { defineComponent, computed, onMounted } from 'vue'
import { useTimeFormatter } from '@/composables/useTimeFormatter'
import { store } from '@/stores'
import { getOrderStatusClass, getOrderStatusLabel } from '@/utils/common/order-status'
import { io } from 'socket.io-client'
const socket = io(import.meta.env.VITE_API_URL)

export default defineComponent({
  components: {},
  name: 'OrderDashboard',
  setup() {
    const { formatTo12HourTime } = useTimeFormatter()
    const customersOrder = computed(() => store.app.getCustomerOrderItems)
    onMounted(() => {
      store.app.getCustomerOrders()
      socket.on('order_update', (updatedOrder) => {
        console.log('Order update received:', updatedOrder)
        store.app.getCustomerOrders()
      })
    })

    return {
      customersOrder,
      formatTo12HourTime,
      getOrderStatusClass,
      getOrderStatusLabel,
    }
  },
})
</script>
