
<template>
  <div class="grid grid-cols-[40px_1fr] grid-rows-2 md:grid-cols-2 sm:grid-rows-1 gap-4 p-4">
    <div class="md:hidden col-start-1 row-start-1 flex items-center">
      <div @click="toggleNavbar" class="flex lg:hidden md:hidden sm:block">
        <svg class="w-8 h-8 text-gray-800 dark:text-white" width="24" height="24" fill="none" viewBox="0 0 24 24">
          <path stroke="currentColor" stroke-linecap="round" stroke-width="2" d="M5 7h14M5 12h14M5 17h14" />
        </svg>
      </div>
    </div>

    <div class="col-start-2 row-start-1 md:col-start-3 text-right">
      <div class="flex flex-inline items-center justify-end gap-4">
        <div v-if="cartItems.length" class="flex items-center justify-end">
          <button
            @click="show = !show"
            class="flex items-center gap-2 px-4 py-2.5 text-black bg-gray-10 hover:bg-gray-50 focus:outline-none font-medium rounded-full border border-gray-300 cursor-pointer shadow-lg"
          >
            <span class="relative">
              <span class="bg-red-700 text-white rounded-full size-5 flex items-center justify-center text-xs absolute -top-4 left-2">{{ cartCount }}</span>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z"
                />
              </svg>
            </span>
            <span class="flex flex-inline items-center gap-2">
              &#8377; {{ cartTotal }}
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-5">
                <path stroke-linecap="round" stroke-linejoin="round" d="m15 11.25-3-3m0 0-3 3m3-3v7.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
            </span>
          </button>
        </div>
        <div v-if="cartItems.length" class="flex items-center justify-end">
          <router-link to="/checkout" custom v-slot="{ navigate }">
            <button
              @click="navigate"
              type="button" class="flex items-center gap-3 text-white bg-gray-800 hover:bg-gray-900 focus:outline-none font-medium rounded-full text-sm px-4 py-2.5 dark:bg-gray-800 dark:hover:bg-gray-700 dark:focus:ring-gray-700 dark:border-gray-700 cursor-pointer shadow-lg">
              Place Order
            </button>
          </router-link>
        </div>
        <router-link
          v-if="hasCustomerToken"
          to="/my-orders"
          class="flex items-center gap-2 rounded-full border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-800 shadow-lg hover:bg-gray-50"
          :aria-label="`My Orders. Current order stage: ${currentOrderStageLabel}`"
        >
          My Orders
          <span class="flex items-center gap-1.5" :title="currentOrderStageLabel">
            <span
              aria-hidden="true"
              class="h-2.5 w-2.5 rounded-full"
              :class="currentOrderStageDotClass"
            />
            <span class="hidden text-xs font-semibold sm:inline" :class="currentOrderStageTextClass">
              {{ currentOrderStageLabel }}
            </span>
          </span>
        </router-link>
      </div>
    </div>

    <div class="col-span-2 row-start-2 md:col-start-1 md:col-span-2 md:row-start-1 flex justify-center">
      <input @input="onSearch($event)" type="text" placeholder="Search" class="w-full lg:w-2/3 border border-gray-300 px-4 py-2 rounded-full focus:outline-none" />
    </div>
  </div>
   <view-cart :show="show" @close="show = false" :modalClass="'max-w-2xl'"></view-cart>
</template>

<script lang="ts">
import { defineComponent, ref, toRefs, watch, reactive, computed, onMounted, onUnmounted } from 'vue'
import ViewCart from '@/components/modal/view-cart.vue'
import { store } from '@/stores'
import { CUSTOMER_TOKEN_CHANGED_EVENT, getCustomerToken } from '@/utils/global/customer-token'
import { COREAPI } from '@/services'
import type { CustomerOrderHistoryOrder } from '@/types/fos'
import { getOrderStatusClass } from '@/utils/common/order-status'
import { io } from 'socket.io-client'

type KitchenStage = 'new' | 'preparing' | 'ready' | 'served'

interface OrderStatusUpdate {
  orderId?: string | number
  order_id?: string | number
  status?: string
  order_status?: string
  kitchen_status?: string
}

export default defineComponent({
  name: 'MenuHeader',
  components: { ViewCart },
  props: {
    navExpand: {
      type: Boolean,
      required: false,
      default: true,
    },
  },
  emits: ['toggleNavbar'],
  setup(_, { emit }) {

    const debounceTimer = ref<number | null>(null)
    const showLogout = ref(false)
    const Obj = reactive({
      show: false,
    })

    const cartItems = computed(() => store.app.getCartItems)
    const cartCount = computed(() => store.app.cartCount)
    const cartTotal = computed(() => store.app.cartTotal)
    const socket = io(import.meta.env.VITE_API_URL)
    const hasCustomerToken = ref(Boolean(getCustomerToken()))
    const currentOrderId = ref<number | null>(null)
    const currentKitchenStage = ref<KitchenStage | null>(null)

    const getKitchenStage = (status: string): KitchenStage | null => {
      switch (status.toLowerCase()) {
        case 'confirmed':
        case 'queued':
          return 'new'
        case 'preparing':
        case 'in_progress':
          return 'preparing'
        case 'ready':
          return 'ready'
        case 'served':
          return 'served'
        default:
          return null
      }
    }

    const currentOrderStageLabel = computed(() => {
      switch (currentKitchenStage.value) {
        case 'new':
          return 'New'
        case 'preparing':
          return 'Preparing'
        case 'ready':
          return 'Ready'
        case 'served':
          return 'Served'
        default:
          return 'No active order'
      }
    })

    const currentOrderStageDotClass = computed(() =>
      currentKitchenStage.value
        ? getOrderStatusClass(currentKitchenStage.value === 'new' ? 'confirmed' : currentKitchenStage.value, 'dashboard')
        : 'bg-gray-300'
    )

    const currentOrderStageTextClass = computed(() => {
      switch (currentKitchenStage.value) {
        case 'new':
          return 'text-blue-600'
        case 'preparing':
          return 'text-amber-600'
        case 'ready':
          return 'text-green-600'
        case 'served':
          return 'text-slate-500'
        default:
          return 'text-gray-400'
      }
    })

    const fetchCurrentOrderStage = async () => {
      if (!getCustomerToken()) {
        currentOrderId.value = null
        currentKitchenStage.value = null
        return
      }

      try {
        const response = await COREAPI.getMyOrders()
        const orders = response.data.flatMap((customer) => customer.orders)
        const latestOrder = orders.reduce<CustomerOrderHistoryOrder | null>(
          (latest, order) => !latest || order.order_id > latest.order_id ? order : latest,
          null,
        )
        currentOrderId.value = latestOrder?.order_id ?? null
        currentKitchenStage.value = latestOrder ? getKitchenStage(latestOrder.order_status) : null
      } catch (error) {
        console.error('Failed to fetch current order stage:', error)
      }
    }

    const updateCustomerTokenState = () => {
      hasCustomerToken.value = Boolean(getCustomerToken())
      void fetchCurrentOrderStage()
    }

    const handleOrderUpdate = (update: OrderStatusUpdate) => {
      const orderId = update.order_id ?? update.orderId
      const status = update.kitchen_status ?? update.order_status ?? update.status
      if (orderId === undefined || !status || Number(orderId) !== currentOrderId.value) return
      currentKitchenStage.value = getKitchenStage(status)
    }

    onMounted(() => {
      window.addEventListener(CUSTOMER_TOKEN_CHANGED_EVENT, updateCustomerTokenState)
      socket.on('order_update', handleOrderUpdate)
      updateCustomerTokenState()
    })
    onUnmounted(() => {
      window.removeEventListener(CUSTOMER_TOKEN_CHANGED_EVENT, updateCustomerTokenState)
      socket.off('order_update', handleOrderUpdate)
      socket.disconnect()
    })

    const showModal = () => {
      Obj.show = true
    }

    watch(showLogout, (newValue) => {
      if (newValue) {
        document.addEventListener('click', outsideClickListener, false)
      } else {
        document.removeEventListener('click', outsideClickListener, false)
      }
    })

    const outsideClickListener = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      const logoutMenu = document.getElementById('logout')
      if (logoutMenu && !logoutMenu.contains(target)) {
        showLogout.value = false
      }
    }

    const toggleNavbar = () => {
      emit('toggleNavbar')
    }

    const onSearch = (e:Event) => {
      if(debounceTimer.value){
        clearTimeout(debounceTimer.value)
      }
      debounceTimer.value = setTimeout(() => {
        const target = e?.target as HTMLInputElement;
        const val = target.value;
        store.app.setSearchVal(val);
      }, 500);
    }

    return {
      ...toRefs(Obj),
      showLogout,
      toggleNavbar,
      showModal,
      cartItems,
      cartCount,
      cartTotal,
      hasCustomerToken,
      currentOrderStageLabel,
      currentOrderStageDotClass,
      currentOrderStageTextClass,
      onSearch
    }
  }

})
</script>

<style scoped>

</style>
