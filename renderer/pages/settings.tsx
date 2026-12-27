import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Head from 'next/head'
import { Box, Text, Button, ButtonText, VStack, HStack, Divider } from '@gluestack-ui/themed'
import { PathField } from '../components/PathField'
import { UpdateSection } from '../components/UpdateSection'
import { api } from '../lib/api'
import type { AppConfig } from '../lib/types'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function SettingsPage() {
  const [config, setConfig] = useState<AppConfig>({ dbPath: null, itemDirectoryPath: null })
  const [loading, setLoading] = useState(true)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { asPath } = useRouter()

  useEffect(() => {
    if (!loading && asPath.endsWith('#updates')) {
      document.getElementById('updates')?.scrollIntoView({ block: 'start' })
    }
  }, [loading, asPath])

  useEffect(() => {
    api
      .getConfig()
      .then(setConfig)
      .finally(() => setLoading(false))
  }, [])

  async function handlePickDb() {
    const picked = await api.pickDbFile()
    if (picked) {
      setConfig((prev) => ({ ...prev, dbPath: picked }))
      setSaveState('idle')
    }
  }

  async function handlePickItemDirectory() {
    const picked = await api.pickItemDirectory()
    if (picked) {
      setConfig((prev) => ({ ...prev, itemDirectoryPath: picked }))
      setSaveState('idle')
    }
  }

  async function handleAutoDetect() {
    const { path, exists } = await api.getDefaultDbPath()
    if (exists) {
      setConfig((prev) => ({ ...prev, dbPath: path }))
      setSaveState('idle')
    } else {
      setErrorMessage(`既定のパスにdata.dbが見つかりませんでした: ${path}`)
    }
  }

  async function handleSave() {
    setSaveState('saving')
    setErrorMessage(null)
    try {
      await api.saveConfig(config)
      setSaveState('saved')
    } catch (error) {
      setSaveState('error')
      setErrorMessage(error instanceof Error ? error.message : String(error))
    }
  }

  if (loading) {
    return (
      <Box p="$8">
        <Text color="$textLight500">読み込み中...</Text>
      </Box>
    )
  }

  return (
    <>
      <Head>
        <title>設定 - BLM Importer</title>
      </Head>
      <Box p="$8" maxWidth={640}>
        <VStack space="lg">
          <VStack space="xs">
            <Text fontSize="$xl" fontWeight="$bold">
              設定
            </Text>
            <Text fontSize="$sm" color="$textLight500">
              BoothLibraryManagerのデータベースとアイテムディレクトリのパスを設定します。
            </Text>
          </VStack>

          <Divider />

          <PathField
            label="data.db のパス"
            description="BoothLibraryManagerのSQLiteデータベースファイル (通常は %APPDATA%\pm.booth.library-manager\data.db)"
            value={config.dbPath}
            placeholder="未設定"
            onBrowse={handlePickDb}
          />

          <HStack>
            <Button variant="link" size="sm" onPress={handleAutoDetect}>
              <ButtonText>既定のパスから自動検出</ButtonText>
            </Button>
          </HStack>

          <Divider />

          <PathField
            label="BLMアイテムディレクトリのパス"
            description="b+商品ID 形式のフォルダが格納されているディレクトリ"
            value={config.itemDirectoryPath}
            placeholder="未設定"
            onBrowse={handlePickItemDirectory}
          />

          <Divider />

          {errorMessage ? (
            <Box bg="$red50" borderRadius="$md" p="$3">
              <Text color="$red600" fontSize="$sm">
                {errorMessage}
              </Text>
            </Box>
          ) : null}

          <HStack space="sm" alignItems="center">
            <Button
              onPress={handleSave}
              isDisabled={!config.dbPath || !config.itemDirectoryPath}
            >
              <ButtonText>保存</ButtonText>
            </Button>
            {saveState === 'saved' ? (
              <Text fontSize="$sm" color="$green600">
                保存しました
              </Text>
            ) : null}
          </HStack>

          <Divider />

          <UpdateSection />
        </VStack>
      </Box>
    </>
  )
}
