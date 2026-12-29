import { request, requestMultipart } from './http'
import { ApiError, type ApiResult, err, ok, run } from '../core/result'
import { todayIso, firstOfMonthIso, nowIso } from '../core/format'
import { asObjectOrNull, intOrNull, parseFirstObject, parseObjectList, str } from '../core/json'
import {
  ConferenceItem, conferenceItemFrom, DamagedItem, damagedItemFrom, DamagedPhoto, damagedPhotoFrom,
  LocalItem, localItemFrom, NamedItem, ProductInfo, ProductSearchResponse, productSearchResponseFrom,
  ProductSearchItem, productSearchItemFrom, ReceiptHeader, ReceiptItem, receiptHeaderFrom, receiptItemFrom,
  ReceiptProductInfo, receiptProductInfoFrom, ShelfLifeItem, shelfLifeItemFrom, StockOccurrence,
  stockOccurrenceFrom, TaskHeader, taskHeaderFrom, TaskProductItem, taskProductItemFrom,
  WeeklyTargetSummary, weeklyTargetSummaryFrom,
} from './models'
import { sessionManager } from '../session'

export interface UploadFile {
  blob: Blob
  name: string
  mimeType: string
}

function appendFile(form: FormData, field: string, file: UploadFile) {
  const mime = file.mimeType || 'image/jpeg'
  form.append(field, file.blob, file.name)
  // O navegador usa o tipo do Blob; recria com o tipo certo se necessário.
  if (file.blob.type !== mime) {
    form.set(field, new Blob([file.blob], { type: mime }), file.name)
  }
}

// ---------- Auth ----------

export const authRepository = {
  async login(username: string, password: string): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('POST', 'auth/login', {
      json: { username: username.trim(), password },
      auth: false,
    }))
    if (!result.ok) {
      if (result.code === 401) return err('Usuário ou senha incorretos.', { code: 401 })
      return result
    }
    const token = result.data?.access_token
    if (typeof token !== 'string' || !token.trim()) return err('Resposta de login inválida.')
    try {
      await sessionManager.login(token)
      return ok(null)
    } catch (e: any) {
      return err(e?.message ?? 'Erro ao processar a sessão.')
    }
  },
}

// ---------- Locais ----------

export const localRepository = {
  async list(): Promise<ApiResult<LocalItem[]>> {
    const result = await run(() => request<any>('GET', 'local/'))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(localItemFrom))
  },
}

// ---------- Produtos ----------

function parseProductOrFriendly(result: ApiResult<any>, barcode: boolean): ApiResult<ProductInfo> {
  if (result.ok) {
    const product = ProductInfo.from(result.data)
    if (product) return ok(product)
    return err('O servidor não retornou um produto válido.')
  }
  if (result.code === 404) {
    return err(
      'Produto não encontrado. ' + (barcode
        ? 'O EAN pode não estar vinculado a um código interno; tente pelo código interno.'
        : 'Confira o código digitado e tente novamente.'),
      { code: 404, notFound: true },
    )
  }
  return result
}

export const productRepository = {
  async lookupByCode(code: string): Promise<ApiResult<ProductInfo>> {
    const result = await run(() => request<any>('GET', `v2/products/${encodeURIComponent(code.trim())}`))
    return parseProductOrFriendly(result, false)
  },
  async lookupByBarcode(barcode: string): Promise<ApiResult<ProductInfo>> {
    const result = await run(() => request<any>('GET', `v2/products/barcode/${encodeURIComponent(barcode.trim())}`))
    return parseProductOrFriendly(result, true)
  },
  async lookupSmart(code: string, fromBarcode = false): Promise<ApiResult<ProductInfo>> {
    const trimmed = code.trim()
    if (!trimmed) return err('Informe o código do produto.')
    const primary = fromBarcode ? await this.lookupByBarcode(trimmed) : await this.lookupByCode(trimmed)
    if (primary.ok) return primary
    const fallback = fromBarcode ? await this.lookupByCode(trimmed) : await this.lookupByBarcode(trimmed)
    if (fallback.ok) return fallback
    return primary
  },
  async searchByName(query: string, local?: number | null, limit = 20, offset = 0, matchAll = true): Promise<ApiResult<ProductSearchResponse>> {
    const trimmed = query.trim()
    if (!trimmed) return err('Informe ao menos uma palavra válida para a busca.')
    const result = await run(() => request<any>('GET', 'v2/products/search', {
      query: {
        q: trimmed,
        local: local ?? undefined,
        limit: Math.min(100, Math.max(1, limit)),
        offset: Math.max(0, offset),
        match_all: matchAll,
      },
    }))
    if (!result.ok) return result
    const obj = asObjectOrNull(result.data)
    if (!obj) return err('Resposta inesperada da busca de produtos.')
    return ok(productSearchResponseFrom(obj))
  },
}

// ---------- Vencimentos (ShelfLife) ----------

export const shelfLifeRepository = {
  async list(): Promise<ApiResult<ShelfLifeItem[]>> {
    const result = await run(() => request<any>('GET', 'shelflife/'))
    if (!result.ok) return result.code === 404 ? ok([]) : result
    return ok(parseObjectList(result.data).map(shelfLifeItemFrom))
  },
  async create(productCode: string, quantity: number, shelflifeDate: string, local: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('POST', 'shelflife/', {
      json: { product_code: productCode, quantity, shelflife_date: shelflifeDate, local },
    }))
    if (!result.ok) return result
    if (result.data === null) return err('Produto não encontrado no sistema. Confira o código.', { code: 404, notFound: true })
    return ok(null)
  },
  async editQuantity(id: number, quantity: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('PUT', 'shelflife/', {
      json: { id, quantity, last_mod: nowIso() },
    }))
    return result.ok ? ok(null) : result
  },
  async delete(id: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('DELETE', `shelflife/${id}`))
    return result.ok ? ok(null) : result
  },
}

// ---------- Avarias (Damaged) ----------

function parseNamed(result: ApiResult<any>): ApiResult<NamedItem[]> {
  if (!result.ok) return result
  const items: NamedItem[] = []
  for (const obj of parseObjectList(result.data)) {
    const id = intOrNull(obj, 'id')
    const name = str(obj, 'name')
    if (id !== null && name !== null) items.push({ id, name })
  }
  return ok(items)
}

export const damagedRepository = {
  async types(): Promise<ApiResult<NamedItem[]>> {
    return parseNamed(await run(() => request<any>('GET', 'damaged/type/')))
  },
  async origins(): Promise<ApiResult<NamedItem[]>> {
    return parseNamed(await run(() => request<any>('GET', 'damaged/origin/')))
  },
  async list(date1: string, date2: string): Promise<ApiResult<DamagedItem[]>> {
    const result = await run(() => request<any>('GET', 'damaged/between', { query: { date1, date2 } }))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(damagedItemFrom))
  },
  async create(productCode: string, quantity: number, damagedDate: string, shelflifeDate: string, type: number, origin: number, local: number): Promise<ApiResult<number>> {
    const result = await run(() => request<any>('POST', 'damaged/', {
      json: {
        product_code: productCode, quantity, damaged_date: damagedDate,
        shelflife_date: shelflifeDate, type, origin, local,
      },
    }))
    if (!result.ok) return result
    const obj = asObjectOrNull(result.data)
    const status = obj ? intOrNull(obj, 'status_code') : null
    if (obj && status !== null && status >= 400) {
      return err('Produto não encontrado no sistema. Confira o código.', { code: status, notFound: status === 404 })
    }
    const id = parseFirstObject(result.data) ? intOrNull(parseFirstObject(result.data), 'id', 'ID', 'pk', 'PK') : null
    if (id === null) return err('O servidor não retornou o id da avaria. Confirme o código do produto.')
    return ok(id)
  },
  async photos(damagedId: number): Promise<ApiResult<DamagedPhoto[]>> {
    const result = await run(() => request<any>('GET', `damaged/photo/${damagedId}`))
    if (!result.ok) return result
    const obj = asObjectOrNull(result.data)
    const arr = obj && Array.isArray(obj.photos) ? obj.photos : Array.isArray(result.data) ? result.data : []
    return ok(arr.filter((p: any) => p && typeof p === 'object').map(damagedPhotoFrom))
  },
  async uploadPhotos(damagedId: number, photos: UploadFile[]): Promise<ApiResult<null>> {
    if (photos.length === 0) return ok(null)
    const form = new FormData()
    photos.forEach((p) => appendFile(form, 'files', p))
    const result = await run(() => requestMultipart<any>(`damaged/${damagedId}/photos`, form))
    return result.ok ? ok(null) : result
  },
  async deleteDamaged(id: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('DELETE', `damaged/${id}`))
    return result.ok ? ok(null) : result
  },
}

// ---------- Conferência ----------

export const conferenceRepository = {
  async list(userId: number): Promise<ApiResult<ConferenceItem[]>> {
    return this.listBetween(firstOfMonthIso(), todayIso(), userId)
  },
  async listBetween(date1: string, date2: string, userId: number): Promise<ApiResult<ConferenceItem[]>> {
    const result = await run(() => request<any>('GET', 'conference/between', {
      query: { date1, date2, user: userId },
    }))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(conferenceItemFrom))
  },
  async create(productCode: string, quantitySystem: number, quantityReal: number, local: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('POST', 'conference/', {
      json: { product_code: productCode, quantity_system: quantitySystem, quantity_real: quantityReal, local, date_: todayIso() },
    }))
    if (!result.ok) return result
    const obj = asObjectOrNull(result.data)
    const status = obj ? intOrNull(obj, 'status_code') : null
    if (obj && status !== null && status >= 400) {
      return err('Produto não encontrado no sistema. Confira o código.', { code: 404, notFound: true })
    }
    return ok(null)
  },
  async delete(id: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('DELETE', `conference/${id}`))
    return result.ok ? ok(null) : result
  },
}

// ---------- Tarefas (Task) ----------

function parseTaskHeaderCreated(result: ApiResult<any>): ApiResult<TaskHeader> {
  if (!result.ok) return result
  const obj = asObjectOrNull(result.data)
  const taskObj = obj ? asObjectOrNull(obj.task) : null
  if (!taskObj) return err('O servidor não retornou a tarefa criada.')
  return ok(taskHeaderFrom(taskObj))
}

export const taskRepository = {
  async list(): Promise<ApiResult<TaskHeader[]>> {
    const result = await run(() => request<any>('GET', 'task/'))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(taskHeaderFrom))
  },
  async items(taskId: number): Promise<ApiResult<TaskProductItem[]>> {
    const result = await run(() => request<any>('GET', `task/items/${taskId}`))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(taskProductItemFrom))
  },
  async generate(quantity: number, branchCode: number, days?: number | null): Promise<ApiResult<TaskHeader>> {
    return parseTaskHeaderCreated(await run(() => request<any>('POST', 'task/', {
      json: { quantity, branch_code: branchCode, days: days ?? null },
    })))
  },
  async generateAdmin(userId: number, quantity: number, branchCode: number, days?: number | null): Promise<ApiResult<TaskHeader>> {
    return parseTaskHeaderCreated(await run(() => request<any>('POST', 'task/admin/', {
      json: { user_id: userId, quantity, branch_code: branchCode, days: days ?? null },
    })))
  },
  async generateAdminCustom(userId: number, branchCode: number, productCodes: string[]): Promise<ApiResult<TaskHeader>> {
    return parseTaskHeaderCreated(await run(() => request<any>('POST', 'task/admin/custom/', {
      json: { user_id: userId, branch_code: branchCode, product_codes: productCodes },
    })))
  },
  async answer(items: { id: number; quantity_system?: number | null; quantity_real?: number | null }[]): Promise<ApiResult<TaskProductItem[]>> {
    const result = await run(() => request<any>('PUT', 'task/items/', { json: items }))
    if (!result.ok) return result
    const obj = asObjectOrNull(result.data)
    const arr = obj && Array.isArray(obj.items) ? obj.items : Array.isArray(result.data) ? result.data : []
    return ok(arr.filter((i: any) => i && typeof i === 'object').map(taskProductItemFrom))
  },
  async adminTasks(userId?: number | null, completed?: boolean | null): Promise<ApiResult<TaskHeader[]>> {
    const result = await run(() => request<any>('GET', 'task/admin/tasks/', {
      query: { user_id: userId ?? undefined, completed: completed ?? undefined },
    }))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(taskHeaderFrom))
  },
  async deleteTask(taskId: number): Promise<ApiResult<boolean>> {
    const result = await run(() => request<any>('DELETE', `task/admin/tasks/${taskId}/`))
    return result.ok ? ok(true) : result
  },
}

// ---------- Recebimento ----------

function errorDetail(obj: any): string | null {
  if (!obj || typeof obj !== 'object') return null
  const detail = obj.detail
  if (detail === null || detail === undefined) return null
  if (typeof detail === 'string') return detail.trim() ? detail : null
  if (typeof detail === 'object') return JSON.stringify(detail)
  return String(detail)
}

export const receiptRepository = {
  async productInfo(code: string, local?: number | null): Promise<ApiResult<ReceiptProductInfo>> {
    const trimmed = code.trim()
    if (!trimmed) return err('Informe o código do produto.')
    const result = await run(() => request<any>('GET', `receipt/product-info/${encodeURIComponent(trimmed)}`, {
      query: { local: local ?? undefined },
    }))
    if (!result.ok) return result
    const obj = asObjectOrNull(result.data)
    if (!obj) return err('Resposta inesperada ao consultar produto.')
    return ok(receiptProductInfoFrom(obj))
  },
  async today(local?: number | null): Promise<ApiResult<ReceiptHeader | null>> {
    const result = await run(() => request<any>('GET', 'receipt/today', { query: { local: local ?? undefined } }))
    if (!result.ok) return result
    if (result.data === null) return ok(null)
    const obj = parseFirstObject(result.data)
    return ok(obj ? receiptHeaderFrom(obj) : null)
  },
  async getById(id: number): Promise<ApiResult<ReceiptHeader>> {
    const result = await run(() => request<any>('GET', `receipt/${id}`))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    if (!obj) return err('Recebimento não encontrado.')
    return ok(receiptHeaderFrom(obj))
  },
  async open(userId: number, userName: string, local?: number | null, observations?: string | null): Promise<ApiResult<ReceiptHeader>> {
    const body: any = { user_id: userId, user_name: userName }
    if (local && local > 0) body.local = local
    if (observations && observations.trim()) body.observations = observations
    const result = await run(() => request<any>('POST', 'receipt/', { json: body }))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    const id = obj ? intOrNull(obj, 'id') ?? -1 : -1
    if (obj && id > 0) return ok(receiptHeaderFrom(obj))
    return err(errorDetail(obj) ?? 'Não foi possível abrir o recebimento do dia.')
  },
  async ensureToday(local: number | null | undefined, userId: number, userName: string): Promise<ApiResult<ReceiptHeader>> {
    const targetLocal = local && local > 0 ? local : null
    const current = await this.today(targetLocal)
    if (!current.ok) return current
    if (current.data) return ok(current.data)
    return this.open(userId, userName, targetLocal)
  },
  async list(params: {
    local?: number | null; date?: string | null; startDate?: string | null; endDate?: string | null
    completed?: boolean | null; limit?: number | null; offset?: number | null
  } = {}): Promise<ApiResult<ReceiptHeader[]>> {
    const result = await run(() => request<any>('GET', 'receipt/', {
      query: {
        local: params.local ?? undefined,
        date: params.date ?? undefined,
        start_date: params.startDate ?? undefined,
        end_date: params.endDate ?? undefined,
        completed: params.completed ?? undefined,
        limit: params.limit ?? undefined,
        offset: params.offset ?? undefined,
      },
    }))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(receiptHeaderFrom))
  },
  async addItem(params: {
    receiptId: number | null
    productCode?: string | null
    isNewProduct: boolean
    productName?: string | null
    quantityPhysical: number
    quantitySystem?: number | null
    receivedQuantity?: number | null
    invoicePhoto?: UploadFile | null
    observations?: string | null
    dockPhotos: UploadFile[]
    shelfPhotos: UploadFile[]
  }): Promise<ApiResult<ReceiptItem>> {
    const form = new FormData()
    if (params.productCode?.trim()) form.append('product_code', params.productCode.trim())
    form.append('is_new_product', String(params.isNewProduct))
    if (params.productName?.trim()) form.append('product_name', params.productName.trim())
    form.append('quantity_physical', String(params.quantityPhysical))
    if (params.quantitySystem !== null && params.quantitySystem !== undefined) form.append('quantity_system', String(params.quantitySystem))
    if (params.receivedQuantity !== null && params.receivedQuantity !== undefined) form.append('received_quantity', String(params.receivedQuantity))
    if (params.invoicePhoto) appendFile(form, 'invoice_photo', params.invoicePhoto)
    if (params.observations?.trim()) form.append('observations', params.observations.trim())
    params.dockPhotos.forEach((p) => appendFile(form, 'dock_photos', p))
    params.shelfPhotos.forEach((p) => appendFile(form, 'shelf_photos', p))

    const result = await run(() => request<any>('POST', 'receipt/items', {
      query: { receipt_id: params.receiptId ?? undefined },
      form,
    }))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    if (!obj) return err('O servidor não retornou os dados do item criado.')
    const status = intOrNull(obj, 'status_code')
    const id = intOrNull(obj, 'id') ?? -1
    if (status !== null && status >= 400) return err(errorDetail(obj) ?? 'Erro ao salvar item de recebimento.', { code: status })
    if (id <= 0) return err(errorDetail(obj) ?? 'O servidor não confirmou o registro do item.')
    return ok(receiptItemFrom(obj))
  },
  async complete(receiptId: number): Promise<ApiResult<ReceiptHeader>> {
    const result = await run(() => request<any>('PATCH', `receipt/${receiptId}/complete`))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    return obj ? ok(receiptHeaderFrom(obj)) : err('Não foi possível finalizar o recebimento.')
  },
  async reopen(receiptId: number): Promise<ApiResult<ReceiptHeader>> {
    const result = await run(() => request<any>('PATCH', `receipt/${receiptId}/reopen`))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    return obj ? ok(receiptHeaderFrom(obj)) : err('Não foi possível reabrir o recebimento.')
  },
  async updateItem(itemId: number, quantityPhysical?: number | null, observations?: string | null, quantitySystem?: number | null, receivedQuantity?: number | null): Promise<ApiResult<ReceiptItem>> {
    const body: any = {}
    if (quantityPhysical !== null && quantityPhysical !== undefined) body.quantity_physical = quantityPhysical
    if (quantitySystem !== null && quantitySystem !== undefined) body.quantity_system = quantitySystem
    if (receivedQuantity !== null && receivedQuantity !== undefined) body.received_quantity = receivedQuantity
    if (observations !== null && observations !== undefined) body.observations = observations
    const result = await run(() => request<any>('PATCH', `receipt/items/${itemId}`, { json: body }))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    return obj ? ok(receiptItemFrom(obj)) : err('Não foi possível atualizar o item.')
  },
  async deleteItem(itemId: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('DELETE', `receipt/items/${itemId}`))
    return result.ok ? ok(null) : result
  },
  async deleteReceipt(receiptId: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('DELETE', `receipt/${receiptId}`))
    return result.ok ? ok(null) : result
  },
  async deletePhoto(itemId: number, photoId: number): Promise<ApiResult<null>> {
    const result = await run(() => request<any>('DELETE', `receipt/items/${itemId}/photos/${photoId}`))
    return result.ok ? ok(null) : result
  },
  async uploadExtraPhotos(itemId: number, photoType: string, photos: UploadFile[]): Promise<ApiResult<null>> {
    if (photos.length === 0) return ok(null)
    const form = new FormData()
    form.append('photo_type', photoType)
    photos.forEach((p) => appendFile(form, 'photos', p))
    const result = await run(() => requestMultipart<any>(`receipt/items/${itemId}/photos`, form))
    return result.ok ? ok(null) : result
  },
  async uploadInvoicePhoto(itemId: number, photo: UploadFile): Promise<ApiResult<ReceiptItem>> {
    const form = new FormData()
    appendFile(form, 'invoice_photo', photo)
    const result = await run(() => requestMultipart<any>(`receipt/items/${itemId}/invoice-photo`, form))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    return obj ? ok(receiptItemFrom(obj)) : err('Não foi possível anexar a foto da nota fiscal.')
  },
}

// ---------- Ocorrências de estoque ----------

export interface AudioUpload {
  blob: Blob
  name: string
  mimeType: string
}

export const stockOccurrenceRepository = {
  async create(params: {
    description?: string | null
    audio?: AudioUpload | null
    photos: UploadFile[]
    productCodes: string[]
    storageLocation?: string | null
    managerNotified: boolean
  }): Promise<ApiResult<StockOccurrence>> {
    const form = new FormData()
    if (params.description?.trim()) form.append('description', params.description.trim())
    if (params.audio) {
      form.append('audio', new Blob([params.audio.blob], { type: params.audio.mimeType }), params.audio.name)
    }
    params.photos.forEach((p) => appendFile(form, 'files', p))
    const uniqueCodes = Array.from(new Set(params.productCodes.map((c) => c.trim()).filter(Boolean)))
    uniqueCodes.forEach((c) => form.append('product_codes', c))
    if (params.storageLocation?.trim()) form.append('storage_location', params.storageLocation.trim())
    form.append('manager_notified', String(params.managerNotified))

    const result = await run(() => requestMultipart<any>('stock-occurrences/', form, 300_000))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    if (!obj) return err('O servidor não retornou a ocorrência criada.')
    const status = intOrNull(obj, 'status_code')
    if (status !== null && status >= 400) return err(errorDetail(obj) ?? 'Erro ao registrar a ocorrência de estoque.', { code: status })
    if (intOrNull(obj, 'id') === null) return err(errorDetail(obj) ?? 'O servidor não confirmou o registro da ocorrência.')
    return ok(stockOccurrenceFrom(obj))
  },
  async list(params: { startDate?: string | null; endDate?: string | null; localId?: number | null; userId?: number | null } = {}): Promise<ApiResult<StockOccurrence[]>> {
    const result = await run(() => request<any>('GET', 'stock-occurrences/', {
      query: {
        start_date: params.startDate ?? undefined,
        end_date: params.endDate ?? undefined,
        local_id: params.localId ?? undefined,
        user_id: params.userId ?? undefined,
      },
    }))
    if (!result.ok) return result
    return ok(parseObjectList(result.data).map(stockOccurrenceFrom))
  },
  async get(id: number): Promise<ApiResult<StockOccurrence>> {
    const result = await run(() => request<any>('GET', `stock-occurrences/${id}`))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    if (!obj) return err('Ocorrência de estoque não encontrada.')
    return ok(stockOccurrenceFrom(obj))
  },
}

// ---------- Metas ----------

export const targetRepository = {
  async weeklyConference(month: string): Promise<ApiResult<WeeklyTargetSummary>> {
    const result = await run(() => request<any>('GET', `target/conference/weekly/${encodeURIComponent(month)}`))
    if (!result.ok) return result
    const obj = parseFirstObject(result.data)
    if (!obj) return err('O servidor não retornou o resumo da meta.')
    return ok(weeklyTargetSummaryFrom(obj))
  },
}

export { ApiError }
