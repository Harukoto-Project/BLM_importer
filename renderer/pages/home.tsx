import { useEffect, useMemo, useRef, useState } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import {
  Box,
  Text,
  Button,
  ButtonText,
  VStack,
  HStack,
  Divider,
  Progress,
  ProgressFilledTrack,
  Spinner,
} from '@gluestack-ui/themed'
import { StatusBadge } from '../components/StatusBadge'
import { api } from '../lib/api'
import type { AppConfig, ImportItemStatus, ScanItem } from '../lib/types'

interface LogLine {
  id: number
  text: string
  tone: 'info' | 'error' | 'success'
}

export default function HomePage() {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [items, setItems] = useState<ScanItem[]>([])
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState({ index: 0, total: 0 })
  const [logLines, setLogLines] = useState<LogLine[]>([])
  const logIdRef = useRef(0)

  useEffect(() => {
    api
      .getConfig()
      .then(setConfig)
      .finally(() => setLoadingConfig(false))
  }, [])

  useEffect(() => {
    return api.onImportProgress((event) => {
      setProgress({ index: event.index + 1, total: event.total })
      setItems((prev) =>
        prev.map((item) =>
          item.folderName === event.folderName
            ? { ...item, status: event.status, message: event.message }
            : item
        )
      )
      appendLog(event.folderName, event.status, event.message)
    })
  }, [])

  function appendLog(folderName: string, status: ImportItemStatus, message?: string) {
    if (status !== 'success' && status !== 'error' && status !== 'fetching') return
    logIdRef.current += 1
    const tone = status === 'error' ? 'error' : status === 'success' ? 'success' : 'info'
    const prefix = status === 'fetching' ? '取得中' : status === 'success' ? '完了' : 'エラー'
    const text = `[${prefix}] ${folderName}${message ? ` - ${message}` : ''}`
    setLogLines((prev) => [...prev.slice(-199), { id: logIdRef.current, text, tone }])
  }

  const unregisteredItems = useMemo(
    () => items.filter((item) => item.status === 'unregistered'),
    [items]
  )

  const isConfigured = Boolean(config?.dbPath && config?.itemDirectoryPath)

  async function handleScan() {
    if (!config?.dbPath || !config?.itemDirectoryPath) return
    setScanning(true)
    setScanError(null)
    try {
      const result = await api.scan(config.dbPath, config.itemDirectoryPath)
      setItems(result.items)
      setLogLines([])
    } catch (error) {
      setScanError(error instanceof Error ? error.message : String(error))
    } finally {
      setScanning(false)
    }
  }

  async function handleImport() {
    if (!config?.dbPath || unregisteredItems.length === 0) return
    setImporting(true)
    setProgress({ index: 0, total: unregisteredItems.length })
    setItems((prev) =>
      prev.map((item) =>
        item.status === 'unregistered' ? { ...item, status: 'pending' } : item
      )
    )
    try {
      await api.startImport(
        config.dbPath,
        unregisteredItems.map((item) => item.folderName)
      )
    } finally {
      setImporting(false)
    }
  }

  async function handleCancel() {
    await api.cancelImport()
  }

  if (loadingConfig) {
    return (
      <Box p="$8">
        <Text color="$textLight500">読み込み中...</Text>
      </Box>
    )
  }

  if (!isConfigured) {
    return (
      <Box p="$8">
        <VStack space="md">
          <Text fontSize="$lg" fontWeight="$bold">
            設定が必要です
          </Text>
          <Text fontSize="$sm" color="$textLight500">
            インポートを開始する前に、data.dbとBLMアイテムディレクトリのパスを設定してください。
          </Text>
          <HStack>
            <Link href="/settings">
              <Button>
                <ButtonText>設定画面へ</ButtonText>
              </Button>
            </Link>
          </HStack>
        </VStack>
      </Box>
    )
  }

  return (
    <>
      <Head>
        <title>インポート - BLM Importer</title>
      </Head>
      <Box p="$8" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <VStack space="md">
          <HStack justifyContent="space-between" alignItems="center">
            <VStack>
              <Text fontSize="$xl" fontWeight="$bold">
                インポート
              </Text>
              <Text fontSize="$xs" color="$textLight500">
                {config?.itemDirectoryPath}
              </Text>
            </VStack>
            <HStack space="sm">
              <Button variant="outline" onPress={handleScan} isDisabled={scanning || importing}>
                {scanning ? <Spinner size="small" mr="$2" /> : null}
                <ButtonText>フォルダをスキャン</ButtonText>
              </Button>
              {importing ? (
                <Button action="negative" onPress={handleCancel}>
                  <ButtonText>キャンセル</ButtonText>
                </Button>
              ) : (
                <Button onPress={handleImport} isDisabled={unregisteredItems.length === 0}>
                  <ButtonText>
                    インポート開始 {unregisteredItems.length > 0 ? `(${unregisteredItems.length})` : ''}
                  </ButtonText>
                </Button>
              )}
            </HStack>
          </HStack>

          {scanError ? (
            <Box bg="$red50" borderRadius="$md" p="$3">
              <Text color="$red600" fontSize="$sm">
                {scanError}
              </Text>
            </Box>
          ) : null}

          {items.length > 0 ? (
            <HStack space="lg">
              <Text fontSize="$sm" color="$textLight500">
                総フォルダ数: {items.length}
              </Text>
              <Text fontSize="$sm" color="$textLight500">
                未登録: {items.filter((i) => i.status === 'unregistered').length}
              </Text>
              <Text fontSize="$sm" color="$textLight500">
                登録済み: {items.filter((i) => i.status === 'registered').length}
              </Text>
            </HStack>
          ) : null}

          {importing ? (
            <VStack space="xs">
              <Progress value={(progress.index / Math.max(progress.total, 1)) * 100} size="sm">
                <ProgressFilledTrack />
              </Progress>
              <Text fontSize="$xs" color="$textLight500">
                {progress.index} / {progress.total} 件処理中
              </Text>
            </VStack>
          ) : null}

          <Divider />
        </VStack>

        <HStack space="md" style={{ flex: 1, minHeight: 0, marginTop: 12 }}>
          <div className="mac-scroll-area" style={{ flex: 1, minHeight: 0 }}>
            {items.length === 0 ? (
              <Text fontSize="$sm" color="$textLight400">
                「フォルダをスキャン」を押してBLMアイテムディレクトリを確認してください。
              </Text>
            ) : (
              <VStack space="xs">
                {items.map((item) => (
                  <HStack
                    key={item.folderName}
                    justifyContent="space-between"
                    alignItems="center"
                    borderBottomWidth={1}
                    borderColor="$borderLight100"
                    py="$2"
                  >
                    <VStack>
                      <Text fontSize="$sm" fontWeight="$medium">
                        {item.folderName}
                      </Text>
                      {item.status === 'error' && item.message ? (
                        <Text fontSize="$xs" color="$red600" numberOfLines={1}>
                          {item.message}
                        </Text>
                      ) : item.status === 'success' && item.message ? (
                        <Text fontSize="$xs" color="$textLight500" numberOfLines={1}>
                          {item.message}
                        </Text>
                      ) : null}
                    </VStack>
                    <StatusBadge status={item.status} />
                  </HStack>
                ))}
              </VStack>
            )}
          </div>

          {logLines.length > 0 ? (
            <div
              className="mac-scroll-area"
              style={{
                flex: 1,
                minHeight: 0,
                background: 'var(--mac-bg-content-alt, #fafafa)',
                borderRadius: 8,
                padding: 12,
                fontFamily: 'ui-monospace, monospace',
              }}
            >
              <VStack space="xs">
                {logLines.map((line) => (
                  <Text
                    key={line.id}
                    fontSize="$xs"
                    color={
                      line.tone === 'error'
                        ? '$red600'
                        : line.tone === 'success'
                          ? '$green600'
                          : '$textLight500'
                    }
                  >
                    {line.text}
                  </Text>
                ))}
              </VStack>
            </div>
          ) : null}
        </HStack>
      </Box>
    </>
  )
}
