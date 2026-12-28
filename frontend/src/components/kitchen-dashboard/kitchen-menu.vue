<template>
  <div class="flex flex-col items-center cursor-pointer">
    <h1 class="text-xl font-bold text-gray-800 dark:text-white">RR Cafe</h1>
    <p class="text-md">Kitchen Dashboard</p>
  </div>
  <nav>
    <ul class="list-none flex flex-col gap-y-1">
      <li v-for="item in category" :key="item.val" @click="onFilterClick(item.val)" :class="{ active: activeFilter === item.val }" class="flex flex-col gap-x-2">
        <a class="flex justify-start px-3 py-1 items-center text-gray-800 cursor-pointer">
          <span class="flex w-full items-center justify-between gap-3 text-md">
            {{ item.name }}
            <span
              class="min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-semibold"
              :class="getStageCountClass(item.val)"
            >
              {{ orderCounts[item.val] }}
            </span>
          </span>
        </a>
      </li>
    </ul>
  </nav>
</template>
<script lang="ts">
import { computed, defineComponent, onMounted, reactive, toRefs } from 'vue'
import { store } from '@/stores'
import type { KitchenDashboard } from '@/types/fos'
import { getOrderStatusClass } from '@/utils/common/order-status'

type KitchenStage = 'new' | 'preparing' | 'ready' | 'served' | 'all'

export default defineComponent({
  name: 'SideMenu',

  setup() {
    const Obj = reactive({
      activeFilter: 'all',
      category: [
        { name: 'New Orders', val: 'new' as KitchenStage },
        { name: 'Preparing', val: 'preparing' as KitchenStage },
        { name: 'Ready', val: 'ready' as KitchenStage },
        { name: 'Completed', val: 'served' as KitchenStage },
        { name: 'All', val: 'all' as KitchenStage },
      ]
    });

    const orderCounts = computed<Record<KitchenStage, number>>(() => {
      const orders: KitchenDashboard[] = store.app.getKitchenOrderItems
      return {
        new: orders.filter((order) => order.order_status === 'confirmed').length,
        preparing: orders.filter((order) => order.order_status === 'preparing').length,
        ready: orders.filter((order) => order.order_status === 'ready').length,
        served: orders.filter((order) => order.order_status === 'served').length,
        all: orders.length,
      }
    })

    const getStageCountClass = (stage: KitchenStage): string => {
      switch (stage) {
        case 'new':
          return getOrderStatusClass('confirmed')
        case 'preparing':
        case 'ready':
          return getOrderStatusClass(stage)
        case 'served':
          return getOrderStatusClass('served')
        default:
          return 'bg-gray-100 text-gray-700'
      }
    }

    const onFilterClick = (val:string) => {
      Obj.activeFilter = val;
      store.app.setKitchenFilterVal(val);
    }

    onMounted(()=>{
      onFilterClick(Obj.activeFilter);
    })

    return {
      ...toRefs(Obj),
      orderCounts,
      getStageCountClass,
      onFilterClick
    }
  },
})
</script>
<style scoped>
  .active { border-left: 3px solid #000; }
</style>
