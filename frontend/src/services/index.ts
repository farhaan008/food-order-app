import { Axios } from '@/plugins/http-common'
import type { Menu, Order, KitchenStatus, UpdateOrder, ApiResponse, createOrderResponse, OrderDashboard, KitchenDashboard, CustomerOrderHistory, CounterDashboardCustomer } from '@/types/fos'
import { type PayloadData } from '../plugins/http.types'
import { getCustomerToken, saveCustomerToken } from '@/utils/global/customer-token'

const createCustomerToken = (): string => {
  const cryptoApi = globalThis.crypto
  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID()
  }

  if (typeof cryptoApi?.getRandomValues !== 'function') {
    throw new Error('Secure random number generation is not available')
  }

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

class Core extends Axios {

  getMenu = (): Promise<ApiResponse<Menu>> => this.request('get', 'api/menu', true);

  createOrder = (params:Order): Promise<ApiResponse<createOrderResponse>> => {
    let token = getCustomerToken()
    if (!token) {
      token = createCustomerToken()
      saveCustomerToken(token)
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

  cancelOrder = (orderId: number): Promise<ApiResponse> => {
    return this.request('put', `api/order/${orderId}/cancel`, true)
  }

  getMyOrders = (): Promise<ApiResponse<CustomerOrderHistory[]>> => {
    const token = getCustomerToken()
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

  markOrderPaymentAsPaid = (orderId: number): Promise<ApiResponse> =>
    this.request('put', `api/order/${orderId}/payment`, true)

  getCustomerOrders = (): Promise<ApiResponse<OrderDashboard[]>> => this.request('get', 'api/order', true);

  getKitchenOrders = (): Promise<ApiResponse<KitchenDashboard[]>> => this.request('get', 'api/kitchen-dashboard', true);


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
