import { Axios } from '@/plugins/http-common'
import type { Menu, Order, KitchenStatus, UpdateOrder, ApiResponse, createOrderResponse, OrderDashboard, KitchenDashboard, CustomerOrderHistory, CounterDashboardCustomer } from '@/types/fos'
import { type PayloadData } from '../plugins/http.types'


class Core extends Axios {

  getMenu = (): Promise<Menu> => this.request('get', 'api/menu', true);

  createOrder = (params:Order): Promise<ApiResponse<createOrderResponse>> => {
    let token = localStorage.getItem('customer_token')
    if (!token) {
      token = crypto.randomUUID()
      localStorage.setItem('customer_token', token)
    }

    return this.request('post', 'api/order', true, params as unknown as PayloadData, {
      headers: {
        'Content-Type': 'application/json',
        'X-Customer-Token': token,
      },
    })
  }

  updateOrder = (orderId: number, params:UpdateOrder): Promise<unknown> => {
    return this.request('put', `api/order/${orderId}`, true, params as unknown as PayloadData);
  }

  getMyOrders = (): Promise<ApiResponse<CustomerOrderHistory[]>> => {
    const token = localStorage.getItem('customer_token')
    if (!token) {
      return Promise.reject(new Error('Customer token is not available'))
    }

    return this.request('get', 'api/order/customer-orders', true, undefined, {
      headers: {
        'X-Customer-Token': token,
      },
    })
  }

  getCounterDashboard = (): Promise<ApiResponse<CounterDashboardCustomer[]>> =>
    this.request('get', 'api/order/counter-dashboard', true)

  getCustomerOrders = (): Promise<OrderDashboard> => this.request('get', 'api/order', true);

  getKitchenOrders = (): Promise<KitchenDashboard> => this.request('get', 'api/kitchen-dashboard', true);


  getPaymentQr = (params:unknown): Promise<unknown> => {
    return this.request('post', 'api/generate-qr', true, params as unknown as PayloadData);
  }

  updateOrderItemKitchenStatus = (orderId: string, itemId: number, params: KitchenStatus): Promise<unknown> =>{
    return this.request('put', `api/order/${orderId}/item/${itemId}/status`, true, params as unknown as PayloadData)
  }

  updateOrderItemAndOrderStatus = (orderId: string, params: KitchenStatus): Promise<unknown> => {
    return this.request('put', `api/order/${orderId}/item/status`, true, params as unknown as PayloadData)
  }

}

export const COREAPI = new Core()
