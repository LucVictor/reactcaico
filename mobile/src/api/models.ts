import { boolOrNull, doubleOrNull, intOrNull, parseFirstObject, str } from '../core/json'
import { daysUntil, formatNumber } from '../core/format'

// ---------- Tipos e mapeadores (espelham data/remote/dto/*.kt) ----------

export interface NamedItem {
  id: number
  name: string
}

export interface LocalItem {
  id: number
  name: string
}

export function localItemFrom(json: any): LocalItem {
  const id = intOrNull(json, 'id') ?? -1
  const name = str(json, 'name', 'local_name', 'description') ?? `Filial ${id}`
  return { id, name }
}

export interface ShelfLifeItem {
  id: number
  productCode: string
  productName: string | null
  quantity: number
  createdDate: string | null
  shelflifeDate: string
  lastMod: string | null
  createdBy: string | null
  local: number
}

export function shelfLifeItemFrom(json: any): ShelfLifeItem {
  return {
    id: intOrNull(json, 'id') ?? -1,
    productCode: str(json, 'product_code') ?? '',
    productName: str(json, 'product_name', 'productName'),
    quantity: doubleOrNull(json, 'quantity') ?? 0,
    createdDate: str(json, 'created_date', 'createdDate'),
    shelflifeDate: str(json, 'shelflife_date', 'shelflifeDate') ?? '',
    lastMod: str(json, 'last_mod', 'lastMod'),
    createdBy: str(json, 'created_by', 'createdBy'),
    local: intOrNull(json, 'local') ?? -1,
  }
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected'

export interface ApprovalFields {
  approvalStatus: ApprovalStatus | null
  rejectionReason: string | null
  approvedBy: string | null
  approvedAt: string | null
}

function approvalStatusFrom(json: any): ApprovalStatus | null {
  const raw = str(json, 'approval_status', 'approvalStatus')
  if (raw === 'pending' || raw === 'approved' || raw === 'rejected') return raw
  return null
}

export function approvalFieldsFrom(json: any): ApprovalFields {
  return {
    approvalStatus: approvalStatusFrom(json),
    rejectionReason: str(json, 'rejection_reason', 'rejectionReason'),
    approvedBy: str(json, 'approved_by', 'approvedBy'),
    approvedAt: str(json, 'approved_at', 'approvedAt'),
  }
}

export interface DamagedItem extends ApprovalFields {
  id: number
  userId: number | null
  productCode: string
  productName: string | null
  quantity: number
  type: number
  origin: number
  damagedDate: string | null
  shelflifeDate: string | null
  createdDate: string | null
  createdBy: string | null
  local: number
  cost: number
  costTotal: number
}

export function damagedItemFrom(json: any): DamagedItem {
  return {
    ...approvalFieldsFrom(json),
    id: intOrNull(json, 'id') ?? -1,
    userId: intOrNull(json, 'user_id', 'userId'),
    productCode: str(json, 'product_code') ?? '',
    productName: str(json, 'product_name', 'productName'),
    quantity: doubleOrNull(json, 'quantity') ?? 0,
    type: intOrNull(json, 'type') ?? -1,
    origin: intOrNull(json, 'origin') ?? -1,
    damagedDate: str(json, 'damaged_date', 'damagedDate'),
    shelflifeDate: str(json, 'shelflife_date', 'shelflifeDate'),
    createdDate: str(json, 'created_date', 'createdDate'),
    createdBy: str(json, 'created_by', 'createdBy'),
    local: intOrNull(json, 'local') ?? -1,
    cost: doubleOrNull(json, 'cost') ?? 0,
    costTotal: doubleOrNull(json, 'cost_total', 'costTotal') ?? 0,
  }
}

export interface ConferenceItem extends ApprovalFields {
  id: number
  userId: number | null
  productCode: string
  productName: string | null
  quantitySystem: number
  quantityReal: number
  difference: number
  costTotal: number
  date: string | null
  createdDate: string | null
  createdBy: string | null
  local: number
}

export function conferenceItemFrom(json: any): ConferenceItem {
  return {
    ...approvalFieldsFrom(json),
    id: intOrNull(json, 'id') ?? -1,
    userId: intOrNull(json, 'user_id', 'userId'),
    productCode: str(json, 'product_code') ?? '',
    productName: str(json, 'product_name', 'productName'),
    quantitySystem: doubleOrNull(json, 'quantity_system', 'quantitySystem') ?? 0,
    quantityReal: doubleOrNull(json, 'quantity_real', 'quantityReal') ?? 0,
    difference: doubleOrNull(json, 'diference', 'difference') ?? 0,
    costTotal: doubleOrNull(json, 'cost_total', 'costTotal') ?? 0,
    date: str(json, 'date_', 'date'),
    createdDate: str(json, 'created_date', 'createdDate'),
    createdBy: str(json, 'created_by', 'createdBy'),
    local: intOrNull(json, 'local') ?? -1,
  }
}

export interface DamagedPhoto {
  id: number
  filename: string
  url: string | null
  createdAt: string | null
}

export function damagedPhotoFrom(json: any): DamagedPhoto {
  return {
    id: intOrNull(json, 'id') ?? -1,
    filename: str(json, 'filename') ?? '',
    url: str(json, 'url'),
    createdAt: str(json, 'created_at', 'createdAt'),
  }
}

export interface ProductSearchItem {
  id: number
  code: string | null
  externalId: number | null
  name: string
  price: number | null
  lastVerification: string | null
  quantitySystem: number | null
  barcodes: string[]
}

export function productSearchItemFrom(json: any): ProductSearchItem {
  const barcodes: string[] = Array.isArray(json?.barcodes)
    ? json.barcodes.filter((b: any) => typeof b === 'string')
    : []
  return {
    id: intOrNull(json, 'id') ?? -1,
    code: str(json, 'code', 'product_code'),
    externalId: intOrNull(json, 'external_id', 'externalId'),
    name: str(json, 'name', 'product_name') ?? 'Produto',
    price: doubleOrNull(json, 'price'),
    lastVerification: str(json, 'last_verification', 'lastVerification'),
    quantitySystem: json?.quantity_system === undefined || json?.quantity_system === null
      ? null : doubleOrNull(json, 'quantity_system'),
    barcodes,
  }
}

export interface ProductSearchResponse {
  query: string
  terms: string[]
  total: number
  limit: number
  offset: number
  items: ProductSearchItem[]
}

export function productSearchResponseFrom(json: any): ProductSearchResponse {
  return {
    query: str(json, 'query') ?? '',
    terms: Array.isArray(json?.terms) ? json.terms.filter((t: any) => typeof t === 'string') : [],
    total: intOrNull(json, 'total') ?? 0,
    limit: intOrNull(json, 'limit') ?? 20,
    offset: intOrNull(json, 'offset') ?? 0,
    items: Array.isArray(json?.items)
      ? json.items.map((i: any) => (i && typeof i === 'object' ? productSearchItemFrom(i) : null)).filter(Boolean) as ProductSearchItem[]
      : [],
  }
}

export interface BarcodeInfo {
  code: string
  unit: string | null
}

export interface StockInfo {
  branchCode: number
  quantity: number
}

/** Produto v2: { product: {...}, barcodes: [...], stocks: [...] } */
export class ProductInfo {
  json: any
  constructor(json: any) {
    this.json = json
  }
  private get productObj(): any {
    return this.json && typeof this.json === 'object' ? this.json.product : null
  }
  private get src(): any {
    return this.productObj || this.json
  }
  get name(): string | null {
    return str(this.src, 'name', 'product_name', 'nome', 'description')
  }
  get code(): string | null {
    return str(this.src, 'code', 'product_code', 'codigo')
  }
  get price(): string | null {
    return str(this.src, 'price', 'preco', 'preço')
  }
  get lastVerification(): string | null {
    return str(this.src, 'last_verification', 'lastVerification')
  }
  get barcodes(): BarcodeInfo[] {
    if (!Array.isArray(this.json?.barcodes)) return []
    return this.json.barcodes
      .filter((b: any) => b && typeof b === 'object')
      .map((b: any) => ({ code: str(b, 'code') ?? '', unit: str(b, 'unit') }))
  }
  get stocks(): StockInfo[] {
    if (!Array.isArray(this.json?.stocks)) return []
    return this.json.stocks
      .filter((s: any) => s && typeof s === 'object')
      .map((s: any) => ({
        branchCode: intOrNull(s, 'branch_code') ?? -1,
        quantity: doubleOrNull(s, 'quantity') ?? 0,
      }))
  }
  stockFor(branch: number): StockInfo | null {
    return this.stocks.find((s) => s.branchCode === branch) ?? null
  }
  static from(element: any): ProductInfo | null {
    const obj = parseFirstObject(element)
    return obj ? new ProductInfo(obj) : null
  }
  static quantityOf(product: ProductInfo | null, branch: number): number | null {
    return product?.stockFor(branch)?.quantity ?? null
  }
}

export interface TaskHeader extends ApprovalFields {
  id: number
  userId: number
  userName: string | null
  quantity: number
  completed: boolean
  branchCode: number
  createdDate: string | null
  itemsConfirmed: number | null
}

export function taskHeaderFrom(json: any): TaskHeader {
  return {
    ...approvalFieldsFrom(json),
    id: intOrNull(json, 'id') ?? -1,
    userId: intOrNull(json, 'user_id', 'userId') ?? -1,
    userName: str(json, 'user_name', 'userName'),
    quantity: intOrNull(json, 'quantity') ?? 0,
    completed: intOrNull(json, 'completed') === 1,
    branchCode: intOrNull(json, 'branch_code', 'branchCode') ?? -1,
    createdDate: str(json, 'created_date', 'createdDate'),
    itemsConfirmed: intOrNull(json, 'items_confirmed', 'itemsConfirmed'),
  }
}

export interface TaskProductItem extends ApprovalFields {
  id: number
  taskId: number
  productExternalId: number
  productCode: string | null
  productName: string | null
  quantitySystem: number | null
  quantityReal: number | null
  difference: number | null
  costTotal: number | null
  stockQuantity: number | null
  createdDate: string | null
  answered: boolean
  displayCode: string | null
}

export function taskProductItemFrom(json: any): TaskProductItem {
  const productCode = str(json, 'code', 'product_code', 'codigo')
    ?? (json?.product && typeof json.product === 'object'
      ? str(json.product, 'code', 'product_code', 'codigo') : null)
  const externalId = intOrNull(json, 'product_external_id', 'productExternalId') ?? -1
  const quantityReal = doubleOrNull(json, 'quantity_real', 'quantityReal')
  return {
    ...approvalFieldsFrom(json),
    id: intOrNull(json, 'id') ?? -1,
    taskId: intOrNull(json, 'task_id', 'taskId') ?? -1,
    productExternalId: externalId,
    productCode,
    productName: str(json, 'product_name', 'productName'),
    quantitySystem: doubleOrNull(json, 'quantity_system', 'quantitySystem'),
    quantityReal,
    difference: doubleOrNull(json, 'difference', 'diference'),
    costTotal: doubleOrNull(json, 'cost_total', 'costTotal'),
    stockQuantity: doubleOrNull(json, 'stock_quantity', 'stockQuantity'),
    createdDate: str(json, 'created_date', 'createdDate'),
    answered: quantityReal !== null,
    displayCode: (productCode && productCode.trim() ? productCode : null) ?? (externalId > 0 ? String(externalId) : null),
  }
}

// ---------- Recebimento ----------

export interface ReceiptProductInfo {
  found: boolean
  code: string | null
  externalId: number | null
  name: string
  price: number | null
  quantitySystem: number
  isNewProduct: boolean
  barcodes: string[]
}

export function receiptProductInfoFrom(json: any): ReceiptProductInfo {
  const found = boolOrNull(json, 'found') ?? false
  const isNew = boolOrNull(json, 'is_new_product') ?? !found
  const barcodes: string[] = Array.isArray(json?.barcodes)
    ? json.barcodes.filter((b: any) => typeof b === 'string') : []
  return {
    found,
    code: str(json, 'code', 'product_code'),
    externalId: intOrNull(json, 'external_id'),
    name: str(json, 'name', 'product_name') ?? '',
    price: doubleOrNull(json, 'price'),
    quantitySystem: doubleOrNull(json, 'quantity_system') ?? 0,
    isNewProduct: isNew,
    barcodes,
  }
}

export interface ReceiptPhoto {
  id: number
  receiptItemId: number
  photoType: string
  filename: string
  filepath: string | null
  url: string | null
  createdAt: string | null
}

export function receiptPhotoFrom(json: any): ReceiptPhoto {
  return {
    id: intOrNull(json, 'id') ?? -1,
    receiptItemId: intOrNull(json, 'receipt_item_id') ?? -1,
    photoType: str(json, 'photo_type') ?? 'dock',
    filename: str(json, 'filename') ?? '',
    filepath: str(json, 'filepath'),
    url: str(json, 'url'),
    createdAt: str(json, 'created_at'),
  }
}

export function isDockPhoto(p: ReceiptPhoto): boolean {
  return p.photoType === 'dock' || p.photoType === 'baia'
}
export function isShelfPhoto(p: ReceiptPhoto): boolean {
  return p.photoType === 'shelf' || p.photoType === 'prateleira'
}

export interface ReceiptItem {
  id: number
  receiptId: number
  productCode: string | null
  isNewProduct: boolean
  productName: string
  quantitySystem: number
  quantityPhysical: number
  receivedQuantity: number
  difference: number
  invoicePhoto: string | null
  userId: number
  userName: string
  receivedAt: string | null
  observations: string | null
  dockPhotos: ReceiptPhoto[]
  shelfPhotos: ReceiptPhoto[]
}

export function receiptItemFrom(json: any): ReceiptItem {
  const isNew = boolOrNull(json, 'is_new_product') ?? (intOrNull(json, 'is_new_product') === 1)
  const objList = (el: any) => (Array.isArray(el) ? el.filter((x: any) => x && typeof x === 'object').map(receiptPhotoFrom) : [])
  const parsedDock: ReceiptPhoto[] = objList(json?.dock_photos ?? json?.baia_photos)
  const parsedShelf: ReceiptPhoto[] = objList(json?.shelf_photos ?? json?.prateleira_photos)
  const general: ReceiptPhoto[] = objList(json?.photos)
  const dock = parsedDock.length > 0 ? parsedDock : general.filter(isDockPhoto)
  const shelf = parsedShelf.length > 0 ? parsedShelf : general.filter(isShelfPhoto)
  const qSystem = doubleOrNull(json, 'quantity_system') ?? 0
  const qPhysical = doubleOrNull(json, 'quantity_physical') ?? 0
  const qReceived = doubleOrNull(json, 'received_quantity') ?? qPhysical
  const diff = doubleOrNull(json, 'difference') ?? (qPhysical - qSystem)
  return {
    id: intOrNull(json, 'id') ?? -1,
    receiptId: intOrNull(json, 'receipt_id') ?? -1,
    productCode: str(json, 'product_code'),
    isNewProduct: isNew,
    productName: str(json, 'product_name') ?? 'Produto sem nome',
    quantitySystem: qSystem,
    quantityPhysical: qPhysical,
    receivedQuantity: qReceived,
    difference: diff,
    invoicePhoto: str(json, 'invoice_photo'),
    userId: intOrNull(json, 'user_id') ?? -1,
    userName: str(json, 'user_name') ?? '',
    receivedAt: str(json, 'received_at'),
    observations: str(json, 'observations'),
    dockPhotos: dock,
    shelfPhotos: shelf,
  }
}

export function allReceiptPhotos(item: ReceiptItem): ReceiptPhoto[] {
  return [...item.dockPhotos, ...item.shelfPhotos]
}

export interface ReceiptHeader {
  id: number
  userId: number
  userName: string
  quantity: number
  local: number
  createdDate: string | null
  timeStamp: string | null
  completed: boolean
  completedAt: string | null
  approved: boolean
  observations: string | null
  photo: string | null
  itemsCount: number
  totalPhysicalQuantity: number
  items: ReceiptItem[]
}

export function receiptHeaderFrom(json: any): ReceiptHeader {
  const isCompleted = boolOrNull(json, 'completed') ?? (intOrNull(json, 'completed') === 1)
  const isApproved = boolOrNull(json, 'approved') ?? (intOrNull(json, 'approved') === 1)
  const items: ReceiptItem[] = Array.isArray(json?.items)
    ? json.items.filter((i: any) => i && typeof i === 'object').map(receiptItemFrom)
    : []
  return {
    id: intOrNull(json, 'id') ?? -1,
    userId: intOrNull(json, 'user_id') ?? -1,
    userName: str(json, 'user_name') ?? '',
    quantity: intOrNull(json, 'quantity') ?? items.length,
    local: intOrNull(json, 'local') ?? -1,
    createdDate: str(json, 'created_date'),
    timeStamp: str(json, 'time_stamp'),
    completed: isCompleted,
    completedAt: str(json, 'completed_at'),
    approved: isApproved,
    observations: str(json, 'observations'),
    photo: str(json, 'photo'),
    itemsCount: intOrNull(json, 'items_count') ?? items.length,
    totalPhysicalQuantity: doubleOrNull(json, 'total_physical_quantity')
      ?? items.reduce((acc, it) => acc + it.quantityPhysical, 0),
    items,
  }
}

// ---------- Ocorrências de estoque ----------

export interface StockOccurrenceProduct {
  id: number
  productCode: string
  productName: string | null
}

export interface StockOccurrencePhoto {
  id: number
  filename: string
  url: string | null
  createdAt: string | null
}

export interface StockOccurrence {
  id: number
  userId: number
  userName: string | null
  local: number
  createdAt: string | null
  storageLocation: string | null
  description: string | null
  audioUrl: string | null
  audioTranscription: string | null
  transcriptionStatus: string
  managerNotified: boolean
  products: StockOccurrenceProduct[]
  photos: StockOccurrencePhoto[]
  hasAudio: boolean
}

export function stockOccurrenceFrom(json: any): StockOccurrence {
  const products: StockOccurrenceProduct[] = Array.isArray(json?.products)
    ? json.products.filter((p: any) => p && typeof p === 'object').map((p: any) => ({
        id: intOrNull(p, 'id') ?? -1,
        productCode: str(p, 'product_code', 'productCode') ?? '',
        productName: str(p, 'product_name', 'productName'),
      }))
    : []
  const photos: StockOccurrencePhoto[] = Array.isArray(json?.photos)
    ? json.photos.filter((p: any) => p && typeof p === 'object').map((p: any) => ({
        id: intOrNull(p, 'id') ?? -1,
        filename: str(p, 'filename') ?? '',
        url: str(p, 'url'),
        createdAt: str(p, 'created_at', 'createdAt'),
      }))
    : []
  const audioUrl = str(json, 'audio_url', 'audioUrl')
  const transcriptionStatus = str(json, 'transcription_status', 'transcriptionStatus') ?? 'sem_audio'
  const audioTranscription = str(json, 'audio_transcription', 'audioTranscription')
  return {
    id: intOrNull(json, 'id') ?? -1,
    userId: intOrNull(json, 'user_id', 'userId') ?? -1,
    userName: str(json, 'user_name', 'userName'),
    local: intOrNull(json, 'local') ?? -1,
    createdAt: str(json, 'created_at', 'createdAt'),
    storageLocation: str(json, 'storage_location', 'storageLocation'),
    description: str(json, 'description'),
    audioUrl,
    audioTranscription,
    transcriptionStatus,
    managerNotified: intOrNull(json, 'manager_notified', 'managerNotified') === 1,
    products,
    photos,
    // Com transcrição "ok" o backend apaga o áudio (audio_url = null), mas o relato continua.
    hasAudio: !!(audioUrl?.trim() || transcriptionStatus !== 'sem_audio' || audioTranscription?.trim()),
  }
}

// ---------- Metas ----------

export interface WeeklyTargetWeek {
  numero: number
  inicio: string
  fim: string
  periodo: string
  quantidade: number
  conferencias: number
  tasks: number
  quantidadeNegativos: number
  metaSemana: number
  faltam: number
  atingiuMeta: boolean
}

export function weeklyTargetWeekFrom(json: any): WeeklyTargetWeek {
  const inicio = str(json, 'inicio') ?? ''
  const fim = str(json, 'fim') ?? ''
  return {
    numero: intOrNull(json, 'numero') ?? 0,
    inicio,
    fim,
    periodo: str(json, 'periodo') ?? [inicio, fim].filter(Boolean).join(' - '),
    quantidade: intOrNull(json, 'quantidade') ?? 0,
    conferencias: intOrNull(json, 'conferencias') ?? 0,
    tasks: intOrNull(json, 'tasks') ?? 0,
    quantidadeNegativos: intOrNull(json, 'quantidade_negativos') ?? 0,
    metaSemana: intOrNull(json, 'meta_semana') ?? 0,
    faltam: intOrNull(json, 'faltam') ?? 0,
    atingiuMeta: boolOrNull(json, 'atingiu_meta') ?? false,
  }
}

export interface WeeklyTargetSummary {
  mes: string
  metaSemanal: number
  periodoInicio: string
  periodoFim: string
  totalMes: number
  totalSemanas: number
  semanasComMetaBatida: number
  progressoPercentual: number
  semanas: WeeklyTargetWeek[]
}

export function weeklyTargetSummaryFrom(json: any): WeeklyTargetSummary {
  const semanas: WeeklyTargetWeek[] = Array.isArray(json?.semanas)
    ? json.semanas.filter((w: any) => w && typeof w === 'object').map(weeklyTargetWeekFrom)
    : []
  return {
    mes: str(json, 'mes') ?? '',
    metaSemanal: intOrNull(json, 'meta_semanal') ?? 0,
    periodoInicio: str(json, 'periodo_inicio') ?? '',
    periodoFim: str(json, 'periodo_fim') ?? '',
    totalMes: intOrNull(json, 'total_mes') ?? 0,
    totalSemanas: intOrNull(json, 'total_semanas') ?? semanas.length,
    semanasComMetaBatida: intOrNull(json, 'semanas_com_meta_batida') ?? 0,
    progressoPercentual: intOrNull(json, 'progresso_percentual') ?? 0,
    semanas,
  }
}

// ---------- Mensagens e avisos ----------

export interface MailboxMessage {
  id: number
  title: string
  message: string
  timestamp: string | null
  read: boolean
  ok: boolean
}

export function mailboxMessageFrom(json: any): MailboxMessage {
  return {
    id: intOrNull(json, 'id') ?? -1,
    title: str(json, 'title') ?? 'Mensagem',
    message: str(json, 'message') ?? '',
    timestamp: str(json, 'timestamp', 'create_date', 'created_at'),
    read: boolOrNull(json, 'read') ?? intOrNull(json, 'read') === 1,
    ok: boolOrNull(json, 'ok_') ?? intOrNull(json, 'ok_') === 1,
  }
}

export interface WarningItem {
  id: number
  title: string | null
  message: string
  read: boolean
  timestamp: string | null
}

export function warningItemFrom(json: any): WarningItem {
  return {
    id: intOrNull(json, 'id') ?? -1,
    title: str(json, 'title'),
    message: str(json, 'message') ?? '',
    read: boolOrNull(json, 'read') ?? intOrNull(json, 'read') === 1,
    timestamp: str(json, 'timestamp', 'create_date', 'created_at'),
  }
}

// ---------- Assistente ----------

export interface AssistantTip {
  id: string
  categoria: string
  prioridade: string
  titulo: string
  mensagem: string
  dados: any
}

export interface AssistantTipsResponse {
  geradoEm: string
  filial: number | null
  administrador: boolean
  dicas: AssistantTip[]
}

export function assistantTipsResponseFrom(json: any): AssistantTipsResponse {
  const tips: AssistantTip[] = Array.isArray(json?.dicas)
    ? json.dicas.filter((t: any) => t && typeof t === 'object').map((t: any) => ({
        id: str(t, 'id') ?? '',
        categoria: str(t, 'categoria') ?? '',
        prioridade: str(t, 'prioridade') ?? 'info',
        titulo: str(t, 'titulo') ?? '',
        mensagem: str(t, 'mensagem') ?? '',
        dados: t.dados ?? {},
      }))
    : []
  return {
    geradoEm: str(json, 'gerado_em') ?? '',
    filial: intOrNull(json, 'filial'),
    administrador: boolOrNull(json, 'administrador') ?? false,
    dicas: tips,
  }
}

export interface AssistantChatResponse {
  reply: string
  model: string
  toolsUsed: string[]
}

export function assistantChatResponseFrom(json: any): AssistantChatResponse {
  return {
    reply: str(json, 'reply') ?? '',
    model: str(json, 'model') ?? '',
    toolsUsed: Array.isArray(json?.tools_used) ? json.tools_used.filter((x: any) => typeof x === 'string') : [],
  }
}

// ---------- Ranking ----------

export interface RankPoint {
  id: number
  userId: number
  actionId: number | null
  localId: number | null
  value: number
  timestamp: string | null
  name: string | null
  productCode: string | null
  baseValue: number
  effortFactor: number
  boost: number
  streakBoost: number
  ruleVersion: string | null
}

export function rankPointFrom(json: any): RankPoint {
  return {
    id: intOrNull(json, 'id') ?? -1,
    userId: intOrNull(json, 'user_id', 'userId') ?? -1,
    actionId: intOrNull(json, 'action_id', 'actionId'),
    localId: intOrNull(json, 'local_id', 'localId'),
    value: doubleOrNull(json, 'value') ?? 0,
    timestamp: str(json, 'time_stamp', 'timestamp'),
    name: str(json, 'name'),
    productCode: str(json, 'product_code', 'productCode'),
    baseValue: doubleOrNull(json, 'base_value') ?? 0,
    effortFactor: doubleOrNull(json, 'effort_factor') ?? 1,
    boost: doubleOrNull(json, 'boost') ?? 0,
    streakBoost: doubleOrNull(json, 'streak_boost') ?? 0,
    ruleVersion: str(json, 'rule_version'),
  }
}

export interface RankBoostUser {
  userId: number
  boostAtrasoAtual: number
  boostDiasAtual: number
  multiplicadorAtual: number
}

export function rankBoostUserFrom(json: any): RankBoostUser {
  return {
    userId: intOrNull(json, 'user_id', 'userId') ?? -1,
    boostAtrasoAtual: doubleOrNull(json, 'boost_atraso_atual') ?? 0,
    boostDiasAtual: doubleOrNull(json, 'boost_dias_atual') ?? 0,
    multiplicadorAtual: doubleOrNull(json, 'multiplicador_atual') ?? 1,
  }
}

export interface RankAnonymousItem {
  posicao: number
  nome: string
  localId: number | null
  total: number
  souEu: boolean
}

export function rankAnonymousItemFrom(json: any): RankAnonymousItem {
  return {
    posicao: intOrNull(json, 'posicao') ?? 0,
    nome: str(json, 'nome') ?? 'Usuário',
    localId: intOrNull(json, 'local_id', 'localId'),
    total: doubleOrNull(json, 'total') ?? 0,
    souEu: boolOrNull(json, 'sou_eu') ?? false,
  }
}

// ---------- Ferramentas de estoque ----------

export interface StockProductItem {
  code: string
  externalId: number | null
  name: string
  pdfStock: number | null
}

export interface StockListing {
  branchCode: number | null
  total: number
  totalCodes: number | null
  missingCodes: string[]
  codes: string[]
  sourceFile: string | null
  items: StockProductItem[]
}

export function stockListingFrom(json: any): StockListing {
  const productItems: StockProductItem[] = Array.isArray(json?.items)
    ? json.items.filter((i: any) => i && typeof i === 'object').map((i: any) => ({
        code: str(i, 'code') ?? '',
        externalId: intOrNull(i, 'external_id', 'externalId'),
        name: str(i, 'name') ?? 'Produto',
        pdfStock: doubleOrNull(i, 'pdf_stock'),
      }))
    : []
  const codes = Array.isArray(json?.codes)
    ? json.codes.map((c: any) => (typeof c === 'string' ? c : String(c))).filter(Boolean)
    : productItems.map((i) => i.code).filter(Boolean)
  const missing = Array.isArray(json?.missing_codes)
    ? json.missing_codes.map((c: any) => (typeof c === 'string' ? c : String(c))).filter(Boolean)
    : []
  return {
    branchCode: intOrNull(json, 'branch_code'),
    total: intOrNull(json, 'total') ?? productItems.length,
    totalCodes: intOrNull(json, 'total_codes', 'pdf_total_codes', 'text_total_codes'),
    missingCodes: missing,
    codes,
    sourceFile: str(json, 'source_file'),
    items: productItems,
  }
}

// ---------- Vencimentos públicos ----------

export interface PublicExpiration {
  id: number
  productCode: string
  productName: string
  quantity: number
  createdDate: string | null
  shelflifeDate: string
  local: number
  daysRemaining: number
}

export function publicExpirationFrom(json: any): PublicExpiration {
  const shelflifeDate = str(json, 'shelflife_date', 'shelflifeDate') ?? ''
  return {
    id: intOrNull(json, 'id') ?? -1,
    productCode: str(json, 'product_code') ?? '',
    productName: str(json, 'product_name') ?? 'Produto',
    quantity: doubleOrNull(json, 'quantity') ?? 0,
    createdDate: str(json, 'created_date'),
    shelflifeDate,
    local: intOrNull(json, 'local') ?? -1,
    daysRemaining: daysUntil(shelflifeDate) ?? 0,
  }
}

export { formatNumber }
