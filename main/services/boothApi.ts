export interface BoothCategory {
  id: number
  name: string
  parent?: {
    name: string
    url?: string
  } | null
  url?: string
}

export interface BoothShop {
  uuid?: string
  name: string
  subdomain: string
  thumbnail_url?: string | null
  url?: string
  verified?: boolean
}

export interface BoothImage {
  caption?: string | null
  original: string
  resized?: string
}

export interface BoothTag {
  name: string
  url?: string
}

export interface BoothVariation {
  id: number
  name: string | null
  price?: number
  status?: string
  type?: string
}

export interface BoothItemResponse {
  id: number
  name: string
  description?: string | null
  is_adult: boolean
  published_at: string
  category: BoothCategory | null
  shop: BoothShop
  images: BoothImage[]
  tags: BoothTag[]
  variations: BoothVariation[]
}

const BOOTH_ITEM_URL = (id: number) => `https://booth.pm/ja/items/${id}.json`

const REQUEST_HEADERS: Record<string, string> = {
  Accept: 'application/json',
  'Accept-Language': 'ja,en;q=0.8',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
}

export class BoothApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number
  ) {
    super(message)
    this.name = 'BoothApiError'
  }
}

export async function fetchBoothItem(boothItemId: number): Promise<BoothItemResponse> {
  let response: Response
  try {
    response = await fetch(BOOTH_ITEM_URL(boothItemId), {
      headers: REQUEST_HEADERS,
    })
  } catch (error) {
    throw new BoothApiError(
      `ネットワークエラー: ${error instanceof Error ? error.message : String(error)}`
    )
  }

  if (response.status === 404) {
    throw new BoothApiError('商品が見つかりません (削除済み、または非公開の可能性があります)', 404)
  }
  if (!response.ok) {
    throw new BoothApiError(`Booth APIエラー: HTTP ${response.status}`, response.status)
  }

  const data = (await response.json()) as BoothItemResponse
  if (!data || typeof data.id !== 'number') {
    throw new BoothApiError('Booth APIのレスポンス形式が不正です')
  }
  return data
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
