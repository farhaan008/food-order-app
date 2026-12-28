<template>
    <div class="w-full">
      <div v-if="kitchenOrders && kitchenOrders.length" class="grid grid-cols-1 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <template v-if="filteredOrders && filteredOrders.length">
          <div
            v-for="item in filteredOrders"
            :key="item.order_id"
            class="flex justify-center items-center rounded-lg border bg-white p-3"
            :class="getKitchenOrderBorderClass(item.items)"
          >
            <div class="flex justify-between w-full flex-col gap-4 h-full">
              <div class="flex items-center justify-between gap-3">
                <h3 class="flex items-center gap-3 text-lg font-semibold text-gray-950">
                  <span
                    aria-hidden="true"
                    class="h-3 w-3 rounded-full"
                    :class="getKitchenStatusDotClass(item.items)"
                  />
                  Order: {{ item.order_id }}
                </h3>
                <span
                  class="inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm"
                  :class="getOrderStatusClass(getKitchenOrderVisualStatus(item.items))"
                >
                  {{ getKitchenStatusLabel(item.items) }}
                </span>
              </div>
              <ul class="list-none border-t border-b border-gray-300 p-3">
                <li v-for="i in item.items" :key="i.id" class="w-full border-gray-200 dark:border-gray-600">
                  <div class="flex items-center space-x-4">
                    <label :for="`${i.id}`" class="flex justify-between w-full py-3 text-sm font-medium text-gray-900 dark:text-gray-300">
                      <span>{{ i.item_name}}</span>
                      <div class="flex flex-inline space-x-3">
                        <span v-if="i.item_size">{{ i.item_size }}</span>
                        <span>{{ i.quantity }}</span>
                      </div>
                    </label>
                    <input :id="`${i.id}`" v-model="i._isReady"
                    :disabled="i.kitchen_status === 'queued' || i.kitchen_status === 'ready' || i.kitchen_status === 'served'"
                    type="checkbox" value="" class="w-6 h-6 ms-3">
                  </div>
                </li>
              </ul>
              <div class="flex justify-between gap-6">
                <button class="rounded-full bg-red-200 px-6 py-2 text-base text-red-700 transition-colors hover:bg-red-300 focus:outline-none focus:ring-2 focus:ring-red-400 disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="checkOrderItemStatus(item.items) !== 'queued'"
                  @click="cancelOrder(item.order_id)">
                  Cancel
                </button>
                <button class="rounded-full px-6 py-2 text-base text-white transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50"
                  :class="getActionButtonClass(item.items)"
                  @click="updateOrderItemAndOrderStatus(`${item.order_id}`, item.items)"
                  :disabled="isActionButtonDisabled(item.items)"
                >
                  {{ getBtnStatusText(item.items) }}
                </button>
              </div>
            </div>
          </div>
        </template>
        <div v-else class="col-span-full">
          <p class="text-md text-center py-3">No results found for the selected filters.</p>
        </div>
      </div>
      <div v-else>
        <p class="text-md py-3 text-center">There are no orders today</p>
      </div>
    </div>
</template>
<script lang="ts">
import { defineComponent, computed, onMounted } from 'vue'
import { store } from '@/stores'
import type { OrderItem, ApiResponse } from '@/types/fos';
import { useKitchenOrdersFilter } from '@/composables/useKitchenOrdersFilter';
import { useOrderSearch } from '@/composables/useOrderSearch'
import { showToast } from '@/utils/common/common-functions'
import { getOrderStatusClass } from '@/utils/common/order-status'
import { COREAPI } from '@/services';
import { io } from 'socket.io-client'
const socket = io(import.meta.env.VITE_API_URL)

export default defineComponent({
  components: { },
  name: 'KitchenDashboard',
  setup() {

    const searchVal = computed(() => store.app.getSearchVal)
    const filterStatus = computed(() => store.app.kitchenFilterVal);
    const kitchenOrders = computed(() => store.app.getKitchenOrderItems);
    const filteredOrders = computed(() => {
      if(searchVal.value){
        return useOrderSearch(kitchenOrders.value, searchVal.value)
      }
      if(filterStatus.value){
        return useKitchenOrdersFilter(kitchenOrders.value, filterStatus.value)
      }else{
        return kitchenOrders.value;
      }
    })


    onMounted(() => {
      store.app.getKitchenOrders();
      socket.on('order_update', (updatedOrder) => {
        console.log('Received order update via WebSocket:', updatedOrder);
        store.app.getKitchenOrders();
      })
    })

    const updateOrderItemAndOrderStatus = (orderId:string, items:OrderItem[]) => {
      const kitchen_status = checkOrderItemStatus(items) as 'queued' | 'preparing' | 'ready' | 'served';
      const params = { kitchen_status: kitchen_status }
      if(kitchen_status === 'queued'){
        params.kitchen_status = 'preparing';
      }
      if(kitchen_status === 'preparing'){
        params.kitchen_status = 'ready';
      }
      if(kitchen_status === 'ready'){
        params.kitchen_status = 'served';
      }
      COREAPI.updateOrderItemAndOrderStatus(orderId, params).then((response) => {
        const apiResponse = response as ApiResponse;
        if(apiResponse && apiResponse.statusCode === 200){
          showToast(apiResponse.message, true )
        }
        store.app.getKitchenOrders();
      }).catch((e) => {
        showToast(e.message, false)
        console.log(e.error)
      });

    }

    const cancelOrder = (orderId: number) => {
      COREAPI.cancelOrder(orderId).then((response:ApiResponse) => {
        if(response && response.statusCode === 200){
          showToast(response.message, true)
          store.app.getKitchenOrders()
        }
      }).catch((e) => {
        showToast(e.message, false)
      })
    }


    const checkOrderItemStatus = (items:OrderItem[]) => {
      if(items.every(e=> e.kitchen_status === 'queued')){
        return 'queued';
      }
      if(items.every(e=> e.kitchen_status === 'ready')){
        return 'ready';
      }
      if(items.every(e=> e.kitchen_status === 'served')){
        return 'served';
      }
      if(items.some(e=> e.kitchen_status === 'preparing')){
        return 'preparing';
      }
      return 'queued';
    }

    const getBtnStatusText = (items:OrderItem[]) => {
      if(items && items.length){
        const status =  checkOrderItemStatus(items);
        switch (status) {
          case 'queued': return 'Start';
          case 'preparing': return 'Ready';
          case 'ready': return 'Complete';
          case 'served': return 'Served';
          default: return 'Queued';
        }
      }
    }

    const getActionButtonClass = (items: OrderItem[]): string => {
      switch (checkOrderItemStatus(items)) {
        case 'queued':
          return 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
        case 'preparing':
          return 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500'
        case 'ready':
          return 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
        case 'served':
          return 'bg-slate-500 hover:bg-slate-600 focus:ring-slate-400'
        default:
          return 'bg-gray-600 hover:bg-gray-700 focus:ring-gray-500'
      }
    }

    const isActionButtonDisabled = (items: OrderItem[]): boolean => {
      const status = checkOrderItemStatus(items);
      if(status === 'served'){
        return true;
      }
      if(status === 'preparing' && !isAllItemChecked(items)){
        return true;
      }
      return false;
    }

    const isAllItemChecked = (items:OrderItem[]): boolean => {
      return items.every((e)=> e._isReady === true )
    }

    const getKitchenOrderVisualStatus = (items: OrderItem[]): string => {
      const status = checkOrderItemStatus(items)
      return status === 'queued' ? 'confirmed' : status
    }

    const getKitchenStatusLabel = (items: OrderItem[]): string => {
      const status = checkOrderItemStatus(items)
      if (status === 'queued') return 'New'
      return status.charAt(0).toUpperCase() + status.slice(1)
    }

    const getKitchenStatusDotClass = (items: OrderItem[]): string =>
      getOrderStatusClass(getKitchenOrderVisualStatus(items), 'dashboard')

    const getKitchenOrderBorderClass = (items: OrderItem[]): string => {
      switch (checkOrderItemStatus(items)) {
        case 'queued':
          return 'border-blue-500'
        case 'preparing':
          return 'border-amber-500'
        case 'ready':
          return 'border-green-600'
        case 'served':
          return 'border-slate-500'
        default:
          return 'border-gray-300'
      }
    }

    return {
      kitchenOrders,
      filteredOrders,
      getOrderStatusClass,
      getKitchenOrderVisualStatus,
      getKitchenStatusLabel,
      getKitchenStatusDotClass,
      getKitchenOrderBorderClass,
      getBtnStatusText,
      getActionButtonClass,
      isAllItemChecked,
      checkOrderItemStatus,
      isActionButtonDisabled,
      updateOrderItemAndOrderStatus,
      cancelOrder
    }
  }
})
</script>
